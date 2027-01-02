"""The parts of a game's frames that teamfights are read from, kept while the video is read for other things.

keep() writes the score bar at the top, the small map and the players' board at the bottom of a frame as one WebP of
about 85 KB, named by the second of the video: <FRAMES>/<game id>/<second>.webp. run_fights.py reads them later, as
often as the reading gets better, without asking YouTube again. Pictures stay in the data folder, never in git.

RECORDER_FIGHT_FRAMES    folder of the kept frames (default: cache/fights in the data folder)
"""

from __future__ import annotations

import glob
import os
from collections.abc import Iterator

import cv2
import numpy as np

import paths

FRAMES = os.environ.get("RECORDER_FIGHT_FRAMES") or os.path.join(paths.CACHE, "fights")
CANVAS = (1344, 726)
# Each part's place on the 1920 x 1080 frame (x, y, width, height) and on the canvas (x, y).
PARTS = {"map": ((0, 0, 400, 440), (0, 0)), "bar": ((528, 0, 864, 184), (400, 0)),
         "board": ((288, 794, 1344, 286), (0, 440))}
QUALITY = [cv2.IMWRITE_WEBP_QUALITY, 82]


CLOSING = (-3, 3)  # seconds from the end of a game at which its last kills can still be counted


def closing(end: float) -> list[float]:
    """The video seconds to look at besides the regular ones: many games end with a fight the last of those misses."""
    return [end + away for away in CLOSING]


def canvas(frame: np.ndarray) -> np.ndarray:
    if frame.shape[:2] != (1080, 1920):
        frame = cv2.resize(frame, (1920, 1080), interpolation=cv2.INTER_CUBIC)
    out = np.zeros((CANVAS[1], CANVAS[0], 3), np.uint8)
    for (x, y, w, h), (to_x, to_y) in PARTS.values():
        out[to_y:to_y + h, to_x:to_x + w] = frame[y:y + h, x:x + w]
    return out


def part(picture: np.ndarray, name: str) -> np.ndarray:
    (_, _, w, h), (x, y) = PARTS[name]
    return picture[y:y + h, x:x + w]


def folder(game_id: str) -> str:
    return os.path.join(FRAMES, game_id)


def has(game_id: str) -> bool:
    return bool(glob.glob(os.path.join(folder(game_id), "*.webp")))


def keep(game_id: str, t: float, frame: np.ndarray) -> None:
    path = os.path.join(folder(game_id), f"{float(t):.1f}.webp")
    if os.path.exists(path):
        return
    os.makedirs(folder(game_id), exist_ok=True)
    ok, data = cv2.imencode(".webp", canvas(frame), QUALITY)
    if ok:
        with open(path + ".part", "wb") as handle:
            handle.write(data.tobytes())
        os.replace(path + ".part", path)


def load(game_id: str) -> Iterator[tuple[float, np.ndarray]]:
    """(second of the video, canvas) of each kept picture of a game, in the order of the video."""
    paths_by_second = sorted((float(os.path.basename(path)[:-len(".webp")]), path)
                             for path in glob.glob(os.path.join(folder(game_id), "*.webp")))
    for t, path in paths_by_second:
        picture = cv2.imread(path)
        if picture is not None and picture.shape[:2] == (CANVAS[1], CANVAS[0]):
            yield t, picture
