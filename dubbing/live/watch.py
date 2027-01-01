"""Plays a video through the trial without a screen and writes down what came of it: `uv run live/watch.py out.json`."""

import json
import sys
import urllib.request

from live import PORT


def main() -> None:
    at = f"http://127.0.0.1:{PORT}"
    start = urllib.request.Request(f"{at}/start?video=thu&to=vi", method="POST", headers={"x-dub": "1"})
    name = json.load(urllib.request.urlopen(start))["id"]
    rows = []
    with urllib.request.urlopen(f"{at}/news/{name}") as news:
        for line in news:
            if line.startswith(b"data: "):
                rows.append(json.loads(line[6:]))
    with open(sys.argv[1], "w", encoding="utf-8") as out:
        json.dump(rows, out, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
