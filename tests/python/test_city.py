import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from server import analyze


class CityTest(unittest.TestCase):
    def test_web(self):
        data = analyze(
            {
                "src/entry.tsx": "import f from './lib'; const A=()=> <div/>",
                "src/lib.ts": "export function f(x:number){if(x && x>1)return 1}",
                "src/b.js": "const l=require('./lib')",
                "node_modules/x.js": "let a=0",
            }
        )
        self.assertEqual(len(data), 3)
        self.assertEqual(data[0]["functions"], [1])
        self.assertEqual(data[0]["deps"], ["src/lib.ts"])
        self.assertEqual(data[2]["deps"], ["src/lib.ts"])
        self.assertEqual(data[1]["score"], 3)

    def test_python(self):
        data = analyze(
            {"a/main.py": "from .helper import foo\nfoo()", "a/helper.py": "def foo():\n    pass"}
        )
        self.assertEqual(data[0]["deps"], ["a/helper.py"])
        self.assertEqual(data[1]["functions"], [1])

    def test_trace(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            (folder / "main.py").write_text("import helper\nhelper.foo()")
            (folder / "helper.py").write_text("def foo(): pass")
            subprocess.run(
                [sys.executable, str(Path("record_calls.py").resolve()), "main.py"],
                cwd=tmp,
                check=True,
            )
            e = json.loads(next(folder.glob("codecity-*.json")).read_text())[0]
            self.assertEqual((e["from"], e["to"]), ("main.py", "helper.py"))

    def test_no_source(self):
        with self.assertRaises(ValueError):
            analyze({"file.md": "no code"})

    def test_multiple_imports(self):
        files = {
            "main.py": "import a, pkg.b as b, c",
            "a.py": "x=1",
            "pkg/b.py": "x=2",
            "c.py": "x=3",
        }
        self.assertEqual(analyze(files)[0]["deps"], ["a.py", "c.py", "pkg/b.py"])

    def test_zip_paths(self):
        import io
        import zipfile

        from server import archive

        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w") as z:
            z.writestr("src/main.py", "import helper")
            z.writestr("src/helper.py", "x=1")
            z.writestr("README.md", "example")
        files = archive(buf.getvalue())["files"]
        self.assertEqual(files[0]["path"], "src/main.py")
        self.assertEqual(files[0]["deps"], ["src/helper.py"])
