"""
Builds what the reader compares with from a capture somebody has checked: the typeface's glyphs, a portrait of every
hero and the six role words of a region.

    python learn.py <run folder> <ranking-manifest.json>            # glyphs, portraits and roles
    python learn.py <run folder> <ranking-manifest.json> --faces    # portraits and roles only
    python learn.py <first run of a region> <another region's manifest> --roles TH    # that region's role words

The manifest is the import body with its evidence: which picture and area each value was read from. A region's first run
has none yet; its heroes are known by their portraits and have the roles they have everywhere else.
"""

import argparse
import json
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image

import board
from read_run import FACES, FORMS, ROLES, ZONES, Faces, pictures_of


def evidence_by_picture(snapshot: dict) -> dict[str, list[tuple[dict, dict]]]:
    names = {image["imageId"]: image["fileName"] for image in snapshot["images"]}
    found = defaultdict(list)
    for hero in snapshot["heroes"]:
        for value in hero["values"]:
            if value["readText"] and value["source"]:
                found[names[value["source"]["imageId"]]].append((hero, value))
    return found


def holds(area: dict, box) -> bool:
    x, y = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    return area["x"] <= x <= area["x"] + area["width"] and area["y"] <= y <= area["y"] + area["height"]


def learn_glyphs(pictures: dict[str, Path], evidence) -> dict[str, np.ndarray]:
    samples = defaultdict(list)
    for name, values in evidence.items():
        picture = board.load(pictures[name])
        mask = board.ink(picture)
        numbers = [boxes for band in board.bands(mask) for boxes in board.glyph_boxes(mask, band)]
        for _, value in values:
            for boxes in numbers:
                whole = board.outline(boxes)
                if holds(value["source"], whole) and len(boxes) == len(value["readText"]):
                    for box, letter in zip(boxes, value["readText"]):
                        samples[letter].append(board.glyph_feature(picture, box, whole))
    return {letter: np.median(np.stack(shapes), axis=0) for letter, shapes in sorted(samples.items())}


def learn_faces(pictures, evidence, glyphs) -> tuple[dict[str, np.ndarray], dict[str, np.ndarray]]:
    """The median portrait of every hero and the median picture of every role word."""
    faces, roles = defaultdict(list), defaultdict(list)
    for name, values in evidence.items():
        for row in board.read_board(board.load(pictures[name]), glyphs):
            boxes = [number.box for number in row.numbers]
            heroes = {
                hero["heroCode"]: hero for hero, value in values if any(holds(value["source"], box) for box in boxes)
            }
            if len(heroes) != 1:
                continue
            code, hero = next(iter(heroes.items()))
            if row.face is not None:
                faces[code].append(row.face)
            if row.role is not None:
                roles[hero["roleOnScreen"]].append(row.role)
    return middle(faces), middle(roles)


def learn_roles(pictures: dict[str, Path], snapshot: dict, glyphs, stored: Faces) -> dict[str, np.ndarray]:
    """The median picture of every role word, the role of each row taken from its hero in another region's snapshot."""
    known = {hero["heroCode"]: hero["roleOnScreen"] for hero in snapshot["heroes"] if hero["heroCode"] not in FORMS}
    roles = defaultdict(list)
    for path in pictures.values():
        for row in board.read_board(board.load(path), glyphs):
            code = stored.find(row.face, None)[0] if row.face is not None and row.role is not None else None
            if code in known:
                roles[known[code]].append(row.role)
    return middle(roles)


def middle(kept: dict[str, list[np.ndarray]]) -> dict[str, np.ndarray]:
    return {name: np.median(np.stack(found), axis=0) for name, found in sorted(kept.items())}


def save_faces(faces: dict[str, np.ndarray], path=FACES) -> None:
    """One sheet of small portraits, 16 across, and the heroes' codes in its order."""
    across, size = 16, board.FACE_SIZE
    sheet = Image.new("RGB", (across * size, -(-len(faces) // across) * size))
    for position, face in enumerate(faces.values()):
        tile = Image.fromarray(np.round(face * 255).astype(np.uint8))
        sheet.paste(tile, (position % across * size, position // across * size))
    sheet.save(path)
    path.with_suffix(".json").write_text(json.dumps(list(faces), indent=1) + "\n", encoding="utf-8")


def main() -> None:
    arguments = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    arguments.add_argument("run", type=Path)
    arguments.add_argument("manifest", type=Path)
    arguments.add_argument("--faces", action="store_true", help="keep the stored glyphs, learn portraits and roles")
    arguments.add_argument("--roles", choices=sorted(ZONES), help="only the role words of this region")
    options = arguments.parse_args()

    snapshot = json.loads(options.manifest.read_text(encoding="utf-8"))["snapshot"]
    pictures = {picture.path.name: picture.path for picture in pictures_of(options.run)}
    if options.roles:
        roles = learn_roles(pictures, snapshot, board.Glyphs.load(), Faces.load())
        np.savez_compressed(ROLES / f"{options.roles}.npz", **roles)
        print(f"{len(roles)} role words of {options.roles}")
        return
    evidence = evidence_by_picture(snapshot)

    if not options.faces:
        glyphs = learn_glyphs(pictures, evidence)
        np.savez_compressed(
            board.HERE / "glyphs.npz", names=np.array("".join(glyphs)), shapes=np.stack(list(glyphs.values()))
        )
    faces, roles = learn_faces(pictures, evidence, board.Glyphs.load())
    save_faces(faces)
    np.savez_compressed(ROLES / f"{snapshot['regionCode']}.npz", **roles)
    print(f"{len(faces)} portraits, {len(roles)} role words")


if __name__ == "__main__":
    main()
