import io
import json
import unittest
import zipfile
from unittest.mock import patch

from backend.delivery import commands, delivery, run_suite, snapshot
from server import supported


class DeliveryTest(unittest.TestCase):
    def setUp(self):
        runner = patch.dict("os.environ", {"CODECITY_TEST_RUNNER": "native"})
        runner.start()
        self.addCleanup(runner.stop)
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w") as z:
            z.writestr("fixture/time_utils.py", "def minutes(n): return n/0")
            z.writestr(
                "fixture/tests/test_time.py",
                "import unittest\nfrom time_utils import minutes\n"
                "class TestTime(unittest.TestCase):\n"
                "    def test_minutes(self): self.assertEqual(minutes(120),2)\n",
            )
        self.archive = buf.getvalue()
        self.repo = dict(repo="fixture/clock", sha="a" * 40, branch="main")
        self.review = dict(
            action="pull_request",
            title="Repair seconds conversion",
            body="Tested locally",
            head="codecity/clock",
            confirm="fixture/clock@codecity/clock->main",
        )

    def request(self, **d):
        return delivery(d, lambda url: self.archive, supported)

    def prepare(self, denominator):
        return self.request(
            action="prepare",
            **self.repo,
            changes={"time_utils.py": f"def minutes(n): return n/{denominator}"},
        )["token"]

    def test_failure_blocks_review(self):
        token = self.prepare(30)
        with self.assertRaises(ValueError):
            self.request(token=token, action="test", trusted=False, suite="unittest")
        failed = self.request(token=token, action="test", trusted=True, suite="unittest")
        self.assertFalse(failed["passed"])
        self.assertIn("AssertionError", failed["log"])
        with self.assertRaises(ValueError):
            self.request(token=token, **self.review)

    @patch("backend.delivery.gh")
    def test_review_and_retry(self, gh):
        token = self.prepare(60)
        with self.assertRaises(ValueError):
            self.request(token=token, **self.review)
        result = self.request(action="test", token=token, trusted=True, suite="unittest")
        self.assertTrue(result["passed"], result["log"])
        with self.assertRaises(ValueError):
            self.request(action="push", token=token, confirm="fixture/clock@main")
        for name in ["main", "MAIN", "../main", "refs/heads/main", "bad.lock", "a//b", "a b"]:
            with self.assertRaises(ValueError):
                self.request(
                    token=token,
                    **{**self.review, "head": name, "confirm": "fixture/clock@" + name + "->main"},
                )
        with self.assertRaises(ValueError):
            self.request(token=token, **{**self.review, "confirm": "other"})
        gh.assert_not_called()
        repo = {"default_branch": "main"}
        base = {"object": {"sha": "a" * 40}}
        head = {"object": {"sha": "b" * 40}}
        gh.side_effect = [repo, head]
        with self.assertRaisesRegex(ValueError, "base branch moved"):
            self.request(token=token, **self.review)
        gh.reset_mock()
        gh.side_effect = [repo, base, ValueError("Reference already exists")]
        with self.assertRaisesRegex(ValueError, "already exists"):
            self.request(token=token, **self.review)
        self.assertEqual(gh.call_count, 3)
        gh.reset_mock()
        gh.side_effect = [
            repo,
            base,
            {},
            {"data": {"createCommitOnBranch": {"commit": {"oid": "b" * 40}}}},
            head,
            ValueError("Network timeout"),
        ]
        partial = self.request(token=token, **self.review)
        self.assertEqual(partial["pending"], "codecity/clock")
        self.assertTrue(partial["committed"])
        self.assertEqual(
            gh.call_args_list[2].args,
            ("repos/fixture/clock/git/refs", {"ref": "refs/heads/codecity/clock", "sha": "a" * 40}),
        )
        commit = gh.call_args_list[3].args[1]["variables"]["input"]
        self.assertEqual(commit["expectedHeadOid"], "a" * 40)
        self.assertEqual(commit["branch"]["refName"], "refs/heads/codecity/clock")
        import base64

        self.assertEqual(
            base64.b64decode(commit["fileChanges"]["additions"][0]["contents"]),
            b"def minutes(n): return n/60",
        )
        self.assertEqual(
            gh.call_args.args,
            (
                "repos/fixture/clock/pulls",
                dict(
                    base="main",
                    head="codecity/clock",
                    title=self.review["title"],
                    body=self.review["body"],
                ),
            ),
        )
        gh.reset_mock()
        gh.side_effect = [
            repo,
            base,
            head,
            [
                dict(
                    number=42,
                    html_url="https://github.com/fixture/clock/pull/42",
                    head={"sha": "b" * 40},
                )
            ],
        ]
        result = self.request(token=token, **self.review)
        self.assertEqual(result["number"], 42)
        self.assertTrue(all(len(call.args) == 1 for call in gh.call_args_list))
        with self.assertRaises(ValueError):
            self.request(token=token, **self.review)

    def test_pytest(self):
        token = self.prepare(60)
        result = self.request(action="test", token=token, trusted=True, suite="pytest")
        self.assertTrue(result["passed"], result["log"])

    def test_node(self):
        files = {
            "package.json": json.dumps({"scripts": {"test": "node --test"}}).encode(),
            "index.js": b"module.exports = 60",
            "index.test.js": b'require("node:assert/strict").equal(require("./index"),60)',
        }
        passed, log = run_suite(files, commands(files)["npm"])
        self.assertTrue(passed, log)
        self.assertIn("index.test.js", log)

    def test_unsafe_paths(self):
        for name in ("../outside.py", "C:/outside.py", "a/../../b.py", "/absolute.py"):
            buf = io.BytesIO()
            with zipfile.ZipFile(buf, "w") as z:
                z.writestr("fixture/" + name, "x")
            with self.assertRaises(ValueError):
                snapshot(buf.getvalue())

    def test_no_tests(self):
        self.assertFalse(run_suite({"demo.py": b""}, [["python", "-m", "unittest", "discover"]])[0])

    @patch.dict("os.environ", {"CODECITY_TEST_RUNNER": "docker"})
    @patch("backend.delivery.shutil.which", return_value=None)
    def test_no_native_fallback(self, which):
        with self.assertRaisesRegex(ValueError, "Docker is required"):
            run_suite({"demo.py": b""}, [["python", "-m", "unittest", "discover"]])

    @patch("backend.delivery.shutil.which", return_value="docker")
    def test_isolation(self, which):
        import tempfile
        from pathlib import Path

        from backend.delivery import isolated_command

        with tempfile.TemporaryDirectory() as tmp:
            for step, network in [
                (["npm", "ci"], "bridge"),
                (["npm", "test"], "none"),
                (["python", "-m", "pytest"], "none"),
            ]:
                _, args = isolated_command(Path(tmp), step)
                self.assertEqual(args[args.index("--network") + 1], network)
                self.assertIn("--read-only", args)
                self.assertIn("--cap-drop=ALL", args)
                self.assertEqual(args.count("--mount"), 1)
                self.assertNotEqual(args[args.index("--user") + 1], "0")
