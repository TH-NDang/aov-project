"""Lines of text in a picture, read by Indra OCR on the CPU.

The models are loaded on the first reading that asks for text and stay loaded. The image bakes them in and points
INDRA_OCR_MODEL_DIR at them, so nothing is downloaded while the service runs.
"""

from __future__ import annotations

import threading
from dataclasses import dataclass

import cv2
import numpy as np


@dataclass
class TextLine:
    text: str
    box: tuple[float, float, float, float]
    confidence: float


class TextReader:
    def __init__(self, threads: int):
        self.threads = threads
        self._ocr = None
        self._lock = threading.Lock()

    def _engine(self):
        with self._lock:
            if self._ocr is None:
                from indra_ocr import OrtOCR, model_dir

                self._ocr = OrtOCR(model_dir(math=False), threads=self.threads, math=False)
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
        page = self._engine()(gray, turn=False)
        return [TextLine(line.text, (line.box[0], line.box[1], line.box[2] - line.box[0], line.box[3] - line.box[1]),
                         float(line.conf)) for line in page.lines if line.text.strip()]

    def self_check(self) -> str:
        """Reads a drawn word, and one written upwards, so an image whose models do not load fails its build check."""
        picture = np.full((360, 480, 3), 255, np.uint8)
        cv2.putText(picture, "ARCANA 10", (12, 56), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (0, 0, 0), 3)
        upwards = np.full((80, 280, 3), 255, np.uint8)
        cv2.putText(upwards, "PLAYER", (12, 56), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (0, 0, 0), 3)
        picture[80:360, 380:460] = cv2.rotate(upwards, cv2.ROTATE_90_COUNTERCLOCKWISE)
        return " ".join(line.text for line in self.lines(picture, turned=True))
