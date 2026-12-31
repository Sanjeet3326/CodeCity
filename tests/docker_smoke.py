"""Integration check for the Docker runner with the test image installed."""

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.delivery import commands, run_suite

os.environ["CODECITY_TEST_RUNNER"] = "docker"
files = {
    "test_isolation.py": b"""import os
def test_container():
    assert os.getuid()!=0
    assert os.listdir('/sys/class/net')==['lo']
    assert os.getcwd()=='/work'
"""
}
passed, log = run_suite(files, commands(files)["pytest"])
print(log)
if not passed:
    raise SystemExit(1)
