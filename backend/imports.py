import io
import json
import re
import urllib.request
import zipfile

from .analysis import analyze, supported


def github(url):
    req = urllib.request.Request(
        "https://api.github.com/repos/" + url, headers={"User-Agent": "CodeCity-local"}
    )
    with urllib.request.urlopen(req, timeout=25) as res:
        data = res.read(20000001)
        if len(data) > 20000000:
            raise ValueError("Repository exceeds 20 MB compressed.")
        return data


def archive(raw, github_zip=False):
    files = {}
    size = 0
    skipped = 0
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        entries = [
            f
            for f in z.infolist()
            if supported(f.filename) and f.file_size and not f.filename.startswith("__MACOSX/")
        ]
        strip = github_zip
        for f in entries:
            p = f.filename.partition("/")[2] if strip else f.filename
            if f.file_size > 150000 or size + f.file_size > 12000000 or len(files) >= 1000:
                skipped += 1
                continue
            size += f.file_size
            files[p] = z.read(f).decode("utf8", "replace")
    return dict(files=analyze(files), skipped=skipped)


def run(d, github=github):
    if "files" in d:
        return dict(files=analyze(d["files"], d.get("knownPaths")))
    repo = d["repo"]
    if not re.fullmatch(r"[\w.-]+/[\w.-]+", repo) or ".." in repo:
        raise ValueError("Enter a public owner/repository.")
    sha = d.get("sha")
    out = {}
    if not sha:
        out["branch"] = json.loads(github(repo))["default_branch"]
        out["history"] = [
            dict(
                id=x["sha"],
                label=x["commit"]["message"].split("\n")[0][:90],
                date=x["commit"]["author"]["date"][:10],
            )
            for x in json.loads(github(repo + "/commits?per_page=12"))
        ][::-1]
        if not out["history"]:
            raise ValueError("No commits found in this repository.")
        sha = out["history"][-1]["id"]
    if not re.fullmatch("[a-f0-9]{40}", sha):
        raise ValueError("Invalid revision")
    return dict(**out, **archive(github(repo + "/zipball/" + sha), True))
