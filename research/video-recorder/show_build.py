"""Prints the build paths of result files with item names: python show_build.py <gameId prefix> ..."""
import glob
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import catalog  # noqa: E402
import paths  # noqa: E402

by_id = {t["id"]: t for t in catalog.things(paths.WIKI, "VN", "vi-VN")}
for prefix in sys.argv[1:]:
    for f in glob.glob(os.path.join(paths.OUT, "builds", prefix + "*.json")):
        r = json.load(open(f, encoding="utf-8"))
        print(r["gameId"][:8], r["status"], r.get("panel"), r.get("notes"))
        for row in r.get("rows") or []:
            steps = [f"{by_id[s['item']]['name']}@{s.get('atSeconds')}" + ("(sold)" if s.get("sold") else "")
                     for s in row["steps"]]
            print(f"  {row['side']:4} {row['lane']:8} {row['hero'] or '?':12}", " > ".join(steps), row["notes"] or "")
