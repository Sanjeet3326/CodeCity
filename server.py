import json
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / ".deps"))
from backend.analysis import analyze as analyze
from backend.analysis import supported
from backend.delivery import delivery
from backend.imports import archive, github
from backend.imports import run as import_project


def run(d):
    return import_project(d, github)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory=ROOT / "dist")

    def end_headers(self):
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def do_POST(self):
        if (
            self.path not in ("/api", "/delivery")
            or self.headers.get("Content-Type") not in ("application/json", "application/zip")
            or self.headers.get("Host") not in ("localhost:4173", "127.0.0.1:4173")
        ):
            return self.send_error(403)
        if self.path == "/delivery" and (
            self.headers.get("Origin") != "http://" + self.headers["Host"]
            or self.headers.get("X-CodeCity") != "review"
            or self.headers.get("Content-Type") != "application/json"
        ):
            return self.send_error(403)
        try:
            length = int(self.headers["Content-Length"])
            if not 0 < length <= 20000000:
                raise ValueError("Upload exceeds 20 MB.")
            raw = self.rfile.read(length)
            if self.path == "/delivery":
                data = delivery(json.loads(raw), github, supported)
            else:
                data = (
                    archive(raw)
                    if self.headers["Content-Type"] == "application/zip"
                    else run(json.loads(raw))
                )
        except Exception as e:
            data = {"error": str(e)}
        buf = json.dumps(data).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(buf)))
        self.end_headers()
        self.wfile.write(buf)


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 4173), Handler).serve_forever()
