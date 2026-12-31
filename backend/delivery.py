"""Explicit, user-initiated tests and GitHub commits for the local game."""

import base64
import difflib
import io
import json
import os
import re
import secrets
import shutil
import signal
import stat
import subprocess
import sys
import tempfile
import threading
import time
import zipfile
from pathlib import Path, PureWindowsPath
from urllib.parse import quote, urlencode

_lock = threading.Lock()
_plans = {}
_test_slot = threading.BoundedSemaphore(1)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def gh(route, payload=None):
    exe = shutil.which("gh")
    require(exe, "Install GitHub CLI and run gh auth login.")
    cmd = [exe, "api", "--hostname", "github.com", route]
    if payload is not None:
        cmd.extend(["--input", "-"])
    proc = subprocess.run(
        cmd,
        input=json.dumps(payload).encode() if payload else b"",
        capture_output=True,
        timeout=45,
        env={**os.environ, "GH_PROMPT_DISABLED": "1"},
    )
    if proc.returncode:
        raise ValueError(
            "GitHub rejected the request. Check gh auth login, write permissions and branch rules. "
            + proc.stderr.decode("utf8", "replace")[:400]
        )
    result = json.loads(proc.stdout)
    if isinstance(result, dict) and result.get("errors"):
        raise ValueError(result["errors"][0]["message"])
    return result


def snapshot(raw):
    files = {}
    seen = set()
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        entries = z.infolist()
        require(
            len(entries) <= 12000 and sum(f.file_size for f in entries) <= 60000000,
            "Full test checkout exceeds 60 MB or 12,000 entries.",
        )
        for entry in entries:
            if entry.is_dir():
                continue
            name = entry.filename.partition("/")[2]
            require(
                name
                and not stat.S_ISLNK(entry.external_attr >> 16)
                and not re.search(r"[\\:\x00-\x1f]", name)
                and all(
                    part not in ("", ".", "..")
                    and part.lower() != ".git"
                    and not part.endswith((" ", "."))
                    and not PureWindowsPath(part).is_reserved()
                    for part in name.split("/")
                )
                and name.casefold() not in seen,
                "Test checkout contains a link, ambiguous name or unsupported path.",
            )
            seen.add(name.casefold())
            files[name] = z.read(entry)
    return files


def commands(files):
    options = {}
    if "package.json" in files:
        try:
            script = (
                json.loads(files["package.json"].decode("utf-8-sig")).get("scripts", {}).get("test")
            )
        except (ValueError, AttributeError):
            script = None
        if script:
            install = []
            if "package-lock.json" in files or "npm-shrinkwrap.json" in files:
                install = [["npm", "ci", "--ignore-scripts", "--no-audit", "--no-fund"]]
            options["npm"] = install + [["npm", "test"]]
    if any(p.endswith(".py") for p in files):
        options["pytest"] = [["python", "-m", "pytest", "-q"]]
        options["unittest"] = [
            ["python", "-m", "unittest", "discover"]
            + (["-s", "tests"] if any(p.startswith("tests/") for p in files) else [])
        ]
    return options


def runner():
    mode = os.environ.get("CODECITY_TEST_RUNNER", "docker")
    require(mode in ("native", "docker"), "Unknown CODECITY_TEST_RUNNER setting.")
    return mode


def isolated_command(root, step):
    docker = shutil.which("docker")
    require(
        docker,
        "Docker is required for isolated tests. Start Docker Desktop and follow the test setup in README.md.",
    )
    name = "codecity-" + secrets.token_hex(12)
    uid = (os.getuid() if hasattr(os, "getuid") else 1000) or 1000
    image = "node:24-bookworm-slim" if step[0] == "npm" else "codecity-python:test"
    # Only the lockfile installation step needs registry access.
    network = "bridge" if step[:2] == ["npm", "ci"] else "none"
    return name, [
        docker,
        "run",
        "--rm",
        "--name",
        name,
        "--network",
        network,
        "--cap-drop=ALL",
        "--security-opt=no-new-privileges",
        "--read-only",
        "--pids-limit=128",
        "--memory=1g",
        "--cpus=2",
        "--user",
        str(uid),
        "--tmpfs",
        "/tmp:rw,nosuid,nodev,size=256m",
        "--mount",
        f"type=bind,src={root},dst=/work",
        "-w",
        "/work",
        "-e",
        "CI=true",
        "-e",
        "HOME=/tmp",
        image,
        *step,
    ]


def run_suite(files, steps):
    isolated = runner() == "docker"
    with tempfile.TemporaryDirectory(prefix="codecity-tests-") as tmp:
        root = Path(tmp)
        for name, content in files.items():
            dest = root / name
            require(root in dest.resolve().parents, "Invalid checkout path.")
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(content)
        if isolated and os.name != "nt" and os.getuid() == 0:
            # Set ownership once, before any container has touched the checkout.
            for path in [root, *root.rglob("*")]:
                os.chown(path, 1000, -1, follow_symlinks=False)
        env = {
            k: v
            for k, v in os.environ.items()
            if k.upper()
            in {
                "PATH",
                "SYSTEMROOT",
                "WINDIR",
                "COMSPEC",
                "PATHEXT",
                "TEMP",
                "TMP",
                "LANG",
                "LC_ALL",
            }
        }
        env.update(
            CI="true",
            HOME=tmp,
            USERPROFILE=tmp,
            APPDATA=tmp,
            LOCALAPPDATA=tmp,
            PYTHONIOENCODING="utf-8",
            NO_COLOR="1",
            npm_config_cache=str(root / ".npm-cache"),
        )
        output = ""
        for step in steps:
            args = [sys.executable, *step[1:]]
            if isolated:
                name, args = isolated_command(root, step)
            elif step[0] == "npm":
                node = shutil.which("node")
                require(node, "Install Node.js and npm to run this project.")
                cli = Path(node).resolve().parent / "node_modules/npm/bin/npm-cli.js"
                if cli.is_file():
                    args = [node, str(cli), *step[1:]]
                else:
                    exe = shutil.which("npm")
                    require(exe, "Install npm to run this project.")
                    args = [exe, *step[1:]]
            with tempfile.TemporaryFile() as log:
                proc = subprocess.Popen(
                    args,
                    stdout=log,
                    stderr=subprocess.STDOUT,
                    stdin=subprocess.DEVNULL,
                    cwd=Path(__file__).resolve().parent if isolated else root,
                    env=None if isolated else env,
                    start_new_session=os.name != "nt",
                )
                try:
                    proc.wait(timeout=180)
                except subprocess.TimeoutExpired:
                    if isolated:
                        subprocess.run([args[0], "rm", "-f", name], capture_output=True, timeout=15)
                        proc.kill()
                    elif os.name == "nt":
                        subprocess.run(
                            [
                                os.path.join(os.environ["SystemRoot"], "System32", "taskkill.exe"),
                                "/PID",
                                str(proc.pid),
                                "/T",
                                "/F",
                            ],
                            capture_output=True,
                        )
                    else:
                        os.killpg(proc.pid, signal.SIGKILL)
                    proc.wait(timeout=10)
                    raise ValueError("Test command exceeded three minutes.")
                log.seek(max(0, log.tell() - 16000))
                result = log.read().decode("utf8", "replace")
            output += "$ " + " ".join(step) + "\n" + result + "\n"
            if proc.returncode:
                return False, output
            if "unittest" in step and not re.search(r"Ran [1-9]\d* tests? in ", result):
                return False, output + "No unittest cases were confirmed."
        return True, output


def prepare(d, github, supported):
    repo, sha, branch = d["repo"], d["sha"], d["branch"]
    require(
        re.fullmatch(r"[\w.-]+/[\w.-]+", repo)
        and ".." not in repo
        and re.fullmatch("[0-9a-f]{40}", sha),
        "Invalid repository or revision.",
    )
    changes = d["changes"]
    require(isinstance(changes, dict) and 0 < len(changes) <= 50, "Select 1 to 50 changed files.")
    files = snapshot(github(repo + "/zipball/" + sha))
    diff = []
    patch = {}
    for name, value in changes.items():
        require(
            name in files
            and supported(name)
            and isinstance(value, str)
            and 0 < len(value) <= 150000,
            "Only edits to existing source files are supported.",
        )
        old = files[name].decode("utf-8")
        if old == value:
            continue
        patch[name] = value.encode()
        rows = difflib.unified_diff(
            old.splitlines(True),
            value.splitlines(True),
            fromfile="a/" + name,
            tofile="b/" + name,
            n=3,
        )
        diff.extend(line.rstrip("\r\n") for line in rows)
    require(patch, "No changes relative to this GitHub revision.")
    steps = commands(files)
    require(
        steps,
        "No root npm test script or Python project found. Download the file to use your own test runner.",
    )
    token = secrets.token_urlsafe(32)
    plan = dict(
        repo=repo,
        sha=sha,
        branch=branch,
        patch=patch,
        steps=steps,
        expiry=time.monotonic() + 1200,
        passed=False,
        busy=False,
    )
    with _lock:
        if len(_plans) >= 20:
            raise ValueError("Too many pending reviews. Try again later.")
        _plans[token] = plan
    return dict(
        token=token,
        runner=runner(),
        diff="\n".join(diff),
        paths=list(patch),
        commands={k: " && ".join(" ".join(s) for s in v) for k, v in steps.items()},
    )


def commit_fix(plan, head, title):
    additions = [
        dict(path=p, contents=base64.b64encode(v).decode()) for p, v in plan["patch"].items()
    ]
    mutation = (
        "mutation($input:CreateCommitOnBranchInput!) { "
        "createCommitOnBranch(input:$input) { commit { oid url } } }"
    )
    data = dict(
        branch=dict(repositoryNameWithOwner=plan["repo"], refName="refs/heads/" + head),
        expectedHeadOid=plan["sha"],
        message=dict(headline=title),
        fileChanges=dict(additions=additions),
    )
    response = gh("graphql", dict(query=mutation, variables=dict(input=data)))
    return response["data"]["createCommitOnBranch"]["commit"]


def open_pr(plan, request):
    repo, branch, sha = plan["repo"], plan["branch"], plan["sha"]
    head, title, body = request.get("head", ""), request.get("title", ""), request.get("body", "")
    require(
        isinstance(head, str)
        and len(head) <= 120
        and head.casefold() != branch.casefold()
        and not head.startswith("refs/")
        and ".." not in head
        and all(
            re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9_.-]*", part) and not part.endswith((".", ".lock"))
            for part in head.split("/")
        ),
        "Choose a new branch name using letters, numbers, underscores, slashes, dots or hyphens.",
    )
    require(
        isinstance(title, str)
        and 0 < len(title.strip()) <= 160
        and "\n" not in title
        and "\r" not in title
        and isinstance(body, str)
        and len(body) <= 10000,
        "Check the pull request title and description.",
    )
    require(
        request.get("confirm") == repo + "@" + head + "->" + branch,
        "Confirm the new branch and pull request destination.",
    )
    require(
        plan.get("head", head) == head, "Continue with the branch already created for this review."
    )
    base = "repos/" + repo
    require(
        gh(base)["default_branch"] == branch, "Default branch changed. Reimport the repository."
    )

    def tip(name):
        return gh(base + "/git/ref/heads/" + quote(name, safe="/"))["object"]["sha"]

    require(
        tip(branch) == sha,
        "The base branch moved. Download your edits and reimport before testing again.",
    )
    if "head" not in plan:
        # Creation fails on an existing ref. Never adopt or update an unrelated branch.
        gh(base + "/git/refs", dict(ref="refs/heads/" + head, sha=sha))
        plan["head"] = head
    if "commit" not in plan:
        plan["commit"] = commit_fix(plan, head, title.strip())
    commit = plan["commit"]
    require(
        tip(head) == commit["oid"],
        "The review branch changed. Check it on GitHub before continuing.",
    )
    # A previous POST may have succeeded despite a network timeout.
    pr = None
    if plan.get("attempted"):
        query = urlencode(dict(state="open", base=branch, head=repo.split("/")[0] + ":" + head))
        pr = next(
            (p for p in gh(base + "/pulls?" + query) if p["head"]["sha"] == commit["oid"]), None
        )
    if not pr:
        plan["attempted"] = True
        pr = gh(base + "/pulls", dict(title=title.strip(), body=body, head=head, base=branch))
    return dict(oid=commit["oid"], url=pr["html_url"], number=pr["number"], head=head, base=branch)


def delivery(d, github, supported):
    action = d["action"]
    with _lock:
        for key, item in list(_plans.items()):
            if item["expiry"] < time.monotonic() and not item["busy"]:
                del _plans[key]
    if action == "prepare":
        return prepare(d, github, supported)
    token = d["token"]
    with _lock:
        plan = _plans.get(token)
        require(plan and not plan["busy"], "Review expired or in use. Start a new review.")
        plan["busy"] = True
    try:
        if action == "test":
            plan["passed"] = False
            require(
                d.get("trusted") is True and d.get("suite") in plan["steps"],
                "Confirm the trusted project and test command.",
            )
            require(_test_slot.acquire(False), "Another test run is active.")
            try:
                files = snapshot(github(plan["repo"] + "/zipball/" + plan["sha"]))
                files.update(plan["patch"])
                passed, log = run_suite(files, plan["steps"][d["suite"]])
                plan["passed"] = passed
                return dict(passed=passed, log=log)
            finally:
                _test_slot.release()
        require(
            action == "pull_request" and plan["passed"],
            "Passing tests and a pull request are required.",
        )
        try:
            result = open_pr(plan, d)
        except Exception as exc:
            if "head" not in plan:
                raise
            return dict(error=str(exc), pending=plan["head"], committed="commit" in plan)
        with _lock:
            del _plans[token]
        return result
    finally:
        with _lock:
            plan["busy"] = False
