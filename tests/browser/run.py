"""Start a dedicated local server for the Edge suite and close it on exit."""

import subprocess
import sys
import time
import urllib.request
from pathlib import Path

root = Path(__file__).resolve().parents[2]
server = subprocess.Popen([sys.executable, "server.py"], cwd=root, stderr=subprocess.DEVNULL)
try:
    for _ in range(50):
        if server.poll() is not None:
            raise RuntimeError("Cannot start CodeCity. Check port 4173 and Python dependencies.")
        try:
            with urllib.request.urlopen("http://127.0.0.1:4173/", timeout=1):
                break
        except OSError:
            time.sleep(0.2)
    else:
        raise RuntimeError("Server did not start")
    (root / "test-results").mkdir(exist_ok=True)
    for script in sys.argv[1:] or [
        "check",
        "visit",
        "gps-check",
        "pilot-check",
        "game-check",
        "repair-check",
        "repo-check",
        "tools-check",
    ]:
        subprocess.run(["node", f"tests/browser/{script}.cjs"], cwd=root, check=True)
finally:
    server.terminate()
    server.wait()
