"""Record calls between project files. Run only your own trusted scripts."""

import json
import runpy
import sys
import time
from functools import lru_cache
from pathlib import Path


def main():
    if len(sys.argv) < 2:
        raise SystemExit("Usage from project root: python record_calls.py script.py [arguments]")
    root = Path.cwd()
    script = Path(sys.argv[1]).resolve(strict=True)
    script.relative_to(root)
    output = root / ("codecity-" + str(time.time_ns()) + ".json")
    events = []
    start = time.monotonic()

    @lru_cache(None)
    def local(name):
        if name.startswith("<"):
            return None
        p = Path(name).resolve()
        if p.is_relative_to(root) and p != Path(__file__).resolve():
            return p.relative_to(root).as_posix()

    def record(frame, event, arg):
        if event != "call" or not frame.f_back or len(events) >= 2000:
            return
        src = local(frame.f_back.f_code.co_filename)
        dest = local(frame.f_code.co_filename)
        if src and dest and src != dest and frame.f_code.co_name != "<module>":
            events.append({"from": src, "to": dest, "ms": round((time.monotonic() - start) * 1000)})

    sys.argv = sys.argv[1:]
    sys.path.insert(0, str(script.parent))
    sys.setprofile(record)
    try:
        runpy.run_path(str(script), run_name="__main__")
    finally:
        sys.setprofile(None)
        if events:
            output.write_text(json.dumps(events), encoding="utf8")
            print(f"Recorded {len(events)} calls in {output}")
        else:
            print("No cross-file calls recorded.")


if __name__ == "__main__":
    main()
