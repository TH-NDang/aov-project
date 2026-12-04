"""The game clock of a broadcast frame: the mm:ss text nearest the top centre, read by the image reader's OCR."""

from __future__ import annotations

import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import paths  # noqa: E402,F401  (puts the image reader on the path)

import cv2  # noqa: E402
import numpy as np  # noqa: E402

from reader.text import TextReader  # noqa: E402

PATTERN = re.compile(r"(?<!\d)(\d{1,2})\s*[:.]\s*(\d{2})(?!\d)")
_reader = TextReader(threads=2)


def read_clock(frame: np.ndarray, band=(0.0, 0.14), span=(0.40, 0.60)) -> tuple[int | None, str]:
    """(game seconds or None, the text read). The clock is drawn in the top bar's middle by every overlay seen."""
    h, w = frame.shape[:2]
    crop = frame[int(h * band[0]):int(h * band[1]), int(w * span[0]):int(w * span[1])]
    scale = max(1.0, 1100 / crop.shape[1])
    crop = cv2.resize(crop, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    lines = _reader.lines(crop)
    best, text = None, ""
    centre = crop.shape[1] / 2
    for line in lines:
        hit = PATTERN.search(line.text.replace(" ", ""))
        if not hit:
            continue
        minutes, seconds = int(hit.group(1)), int(hit.group(2))
        if seconds >= 60 or minutes > 59:
            continue
        x = line.box[0] + line.box[2] / 2
        if best is None or abs(x - centre) < best[0]:
            best = (abs(x - centre), minutes * 60 + seconds, line.text)
    if best is None:
        return None, " | ".join(l.text for l in lines)[:80]
    return best[1], best[2]


if __name__ == "__main__":
    for f in sys.argv[1:]:
        print(os.path.basename(f), read_clock(cv2.imread(f)))
