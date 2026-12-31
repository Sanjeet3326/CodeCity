import io
import json
import unittest
import zipfile
from unittest.mock import patch

from server import analyze, run


class DiagnosticsTest(unittest.TestCase):
    def test_github_archive_and_rescan(self):
        bundle = io.BytesIO()
        with zipfile.ZipFile(bundle, "w") as z:
            z.writestr(
                "clock-main/src/time.ts",
                'import {x} from "./x";\nfunction minutes(n:number){return n/0}',
            )
            z.writestr("clock-main/src/x.ts", "export const x=0")
        commits = [
            {"sha": "a" * 40, "commit": {"message": "release", "author": {"date": "2025-10-10"}}}
        ]
        with patch(
            "server.github",
            side_effect=[
                b'{"default_branch":"main"}',
                json.dumps(commits).encode(),
                bundle.getvalue(),
            ],
        ):
            result = run({"repo": "fixture/clock"})
        first = result["files"][0]
        self.assertEqual(first["path"], "src/time.ts")
        self.assertEqual(first["bugs"][0]["line"], 2)
        self.assertEqual(first["bugs"][0]["floor"], 0)
        fixed = run(
            {
                "files": {first["path"]: first["source"].replace("/0", "/60")},
                "knownPaths": [f["path"] for f in result["files"]],
            }
        )["files"][0]
        self.assertFalse(fixed["bugs"])
        self.assertEqual(fixed["deps"], ["src/x.ts"])

    def test_nested_functions_and_top_level(self):
        s = 'const f=()=>{function g(x){return x===NaN} return g(2)}; const d={x:1,"x":2}'
        issues = analyze({"a.js": s})[0]["bugs"]
        self.assertEqual([(b["rule"], b["floor"]) for b in issues], [("nan", 1), ("duplicate", -1)])

    def test_python(self):
        s = 'def f(xs=[]):\n    return {"a":1,"a":xs[0]//0}'
        self.assertEqual(
            [i["rule"] for i in analyze({"m.py": s})[0]["bugs"]], ["shared", "duplicate", "zero"]
        )
        self.assertEqual(analyze({"m.py": "def f(:\n return 2"})[0]["bugs"][0]["rule"], "syntax")

    def test_comments_and_strings_do_not_trigger(self):
        for f in analyze(
            {"a.py": '# return 1/0\nx = "x/0"', "a.js": "// x===NaN\nfunction f(){return 0/1}"}
        ):
            self.assertFalse(f["bugs"])
