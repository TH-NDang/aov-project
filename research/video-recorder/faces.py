"""Pictures of pick cards and ban circles the reader found no hero on (run_unread keeps them under faces/unread), shown
to the owner to name. A named picture becomes an old look of its hero (faces/known/<hero id>/), which the reader
compares from then on.

  faces.py sheet                 out/faces_sheet_<k>.png, a number on each picture, the hero the game's record leaves
                                 for it beside it when there is one; out/faces_sheet.json keeps what each number is
  faces.py name <n> <hero code>  keeps picture n of the last sheet as an old look of that hero
  faces.py guesses <n> [<n> ...] keeps those pictures as old looks of the hero beside them
"""
import json
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import cv2  # noqa: E402
import numpy as np  # noqa: E402

import catalog  # noqa: E402
import paths  # noqa: E402

SHEET = os.path.join(paths.OUT, "faces_sheet.json")
TILE = (240, 150)
PER_ROW = 6
PER_SHEET = 36


def faces() -> list[dict]:
    """Every kept picture with its game, card and guess, guessed ones first, by hero."""
    root = os.path.join(paths.OUT, "unread")
    out = []
    for name in sorted(os.listdir(root)):
        if not name.endswith(".json"):
            continue
        with open(os.path.join(root, name), encoding="utf-8") as handle:
            r = json.load(handle)
        d = r.get("draft") or {}
        for c in d.get("cards") or []:
            if c.get("face") and os.path.exists(os.path.join(paths.DATA, c["face"])):
                out.append({"face": c["face"], "guess": c.get("guess"), "gameId": r["gameId"], "video": r.get("video"),
                            "side": c["side"], "seat": f"{c['side'][0]}{c['place'] + 1}"})
        # Ban circles of a draft drawn in two columns: "B ban 2.1" is the first circle of blue's second ban line.
        for b in d.get("banFaces") or []:
            if os.path.exists(os.path.join(paths.DATA, b["face"])):
                out.append({"face": b["face"], "guess": None, "gameId": r["gameId"], "video": r.get("video"),
                            "side": b["side"], "seat": f"{b['side'][0]} ban {b['phase'] + 1}.{b['slot'] + 1}"})
    return sorted(out, key=lambda f: (f["guess"] is None, f["guess"] or "", f["face"]))


def _picture(data: bytes | None, size: int):
    if not data:
        return np.full((size, size, 3), 40, np.uint8)
    image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    return cv2.resize(image, (size, size), interpolation=cv2.INTER_AREA) if image is not None else _picture(None, size)


def sheet():
    heroes = {t["id"]: t for t in catalog.things(paths.WIKI, "VN", "vi-VN") if t["kind"] == "hero"}
    found = faces()
    index = []
    for k in range(0, len(found), PER_SHEET):
        part = found[k:k + PER_SHEET]
        rows = (len(part) + PER_ROW - 1) // PER_ROW
        canvas = np.full((rows * TILE[1], PER_ROW * TILE[0], 3), 255, np.uint8)
        for i, f in enumerate(part):
            n = k + i + 1
            x, y = (i % PER_ROW) * TILE[0], (i // PER_ROW) * TILE[1]
            with open(os.path.join(paths.DATA, f["face"]), "rb") as handle:
                canvas[y + 8:y + 108, x + 8:x + 108] = _picture(handle.read(), 100)
            hero = heroes.get(f["guess"]) if f["guess"] else None
            if hero and hero["icons"]:
                canvas[y + 8:y + 108, x + 124:x + 224] = _picture(catalog.icon_fetch(hero["icons"][0]), 100)
            label = f"#{n}" + (f" = {hero['code']}?" if hero else "  ?")
            cv2.putText(canvas, label, (x + 8, y + 128), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 0), 1, cv2.LINE_AA)
            cv2.putText(canvas, f"{f['video']} {f['seat']}", (x + 8, y + 144),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.4, (90, 90, 90), 1, cv2.LINE_AA)
            index.append(dict(f, number=n, guessCode=hero["code"] if hero else None))
        path = os.path.join(paths.OUT, f"faces_sheet_{k // PER_SHEET + 1}.png")
        cv2.imwrite(path, canvas)
        print(path)
    with open(SHEET, "w", encoding="utf-8") as handle:
        json.dump(index, handle, ensure_ascii=False, indent=1)
    print(len(found), "pictures,", sum(1 for f in found if f["guess"]), "with a hero beside them")


def keep(number: int, hero_id: str):
    with open(SHEET, encoding="utf-8") as handle:
        f = next(x for x in json.load(handle) if x["number"] == number)
    folder = os.path.join(catalog.FACES, hero_id)
    os.makedirs(folder, exist_ok=True)
    seat = f.get("seat") or f"{f['side'][0]}{f['place'] + 1}"  # sheets made before ban circles say "place"
    target = os.path.join(folder, f"{f['gameId'][:8]}-{seat.lower().replace(' ', '-')}.png")
    shutil.copyfile(os.path.join(paths.DATA, f["face"]), target)
    print(number, "->", target)


def main():
    if sys.argv[1] == "sheet":
        sheet()
    elif sys.argv[1] == "name":
        heroes = {t["code"]: t["id"] for t in catalog.things(paths.WIKI, "VN", "vi-VN") if t["kind"] == "hero"}
        keep(int(sys.argv[2]), heroes[sys.argv[3]])
    elif sys.argv[1] == "guesses":
        with open(SHEET, encoding="utf-8") as handle:
            index = {x["number"]: x for x in json.load(handle)}
        for n in map(int, sys.argv[2:]):
            if index[n].get("guess"):
                keep(n, index[n]["guess"])


if __name__ == "__main__":
    main()
