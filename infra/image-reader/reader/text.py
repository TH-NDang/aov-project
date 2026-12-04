"""Lines of text in a picture, read by Indra OCR on the CPU.

The models are loaded on the first reading that asks for text and stay loaded. The image bakes them in and points
INDRA_OCR_MODEL_DIR at them, so nothing is downloaded while the service runs.
"""

from __future__ import annotations

import threading
from dataclasses import dataclass

import cv2
import numpy as np

# Side, in pixels, the text detector also reads a picture at. Its own side (1024) shrinks a broadcast screenshot of 1280
# or 1920 pixels until the player names on the cards, 10 to 15 pixels high, are too small to be found; at 2048 they keep
# their size or grow. Heavy headline type reads better at the detector's own side, so the picture is read at both and
# the lines of both are kept. A small picture is not grown more than twice: its letters only break apart.
DETECT_SIDE = 2048
MAX_GROWTH = 2
# A line read again at the second side, with the same text and over the same place, is the same line.
SAME_PLACE = 0.5


@dataclass
class TextLine:
    text: str
    box: tuple[float, float, float, float]
    confidence: float


class TextReader:
    def __init__(self, threads: int):
        self.threads = threads
        self._ocr = None
        self._side = 0
        self._lock = threading.Lock()
        self._reading = threading.Lock()

    def _engine(self):
        with self._lock:
            if self._ocr is None:
                from indra_ocr import OrtOCR, model_dir

                self._ocr = OrtOCR(model_dir(math=False), threads=self.threads, math=False)
                self._side = self._ocr.long_side
            return self._ocr

    def lines(self, bgr: np.ndarray, turned: bool = False) -> list[TextLine]:
        """The lines of the picture. `turned` also reads the lines written upwards, as broadcasts write names along the
        side of a player's card, from the picture turned a quarter clockwise; their boxes are in the picture's pixels."""
        gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
        # Screens are upright: no orientation model, which would turn the whole picture.
        lines = self._read(gray)
        if turned:
            height = gray.shape[0]
            for line in self._read(cv2.rotate(gray, cv2.ROTATE_90_CLOCKWISE)):
                x, y, w, h = line.box
                lines.append(TextLine(line.text, (y, height - x - w, h, w), line.confidence))
        return lines

    def _read(self, gray: np.ndarray) -> list[TextLine]:
        engine = self._engine()
        lines: list[TextLine] = []
        # The engine keeps the page it is reading and is told its side for each reading: one reading at a time.
        with self._reading:
            larger = min(DETECT_SIDE, MAX_GROWTH * max(gray.shape))
            for side in dict.fromkeys([self._side, max(self._side, larger)]):
                engine.long_side = side
                for line in engine(gray, turn=False).lines:
                    if not line.text.strip():
                        continue
                    read = TextLine(line.text, (line.box[0], line.box[1], line.box[2] - line.box[0],
                                                line.box[3] - line.box[1]), float(line.conf))
                    if not any(read.text == known.text and overlap(read.box, known.box) > SAME_PLACE
                               for known in lines):
                        lines.append(read)
        return lines

    def self_check(self) -> str:
        """Reads a drawn word, and one written upwards, so an image whose models do not load fails its build check."""
        picture = np.full((360, 480, 3), 255, np.uint8)
        cv2.putText(picture, "ARCANA 10", (12, 56), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (0, 0, 0), 3)
        upwards = np.full((80, 280, 3), 255, np.uint8)
        cv2.putText(upwards, "PLAYER", (12, 56), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (0, 0, 0), 3)
        picture[80:360, 380:460] = cv2.rotate(upwards, cv2.ROTATE_90_COUNTERCLOCKWISE)
        return " ".join(line.text for line in self.lines(picture, turned=True))


def overlap(a, b) -> float:
    """How much of the smaller of two boxes the other covers."""
    ox = max(0.0, min(a[0] + a[2], b[0] + b[2]) - max(a[0], b[0]))
    oy = max(0.0, min(a[1] + a[3], b[1] + b[3]) - max(a[1], b[1]))
    return ox * oy / max(min(a[2] * a[3], b[2] * b[3]), 1e-9)
