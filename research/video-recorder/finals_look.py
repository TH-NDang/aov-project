"""Looks for the award of a final's best player (finals_mvp.py) among the frames after the last game: a quick look at
small ones, a close one around those that name the award or a player."""

from __future__ import annotations

import os

import cv2
import numpy as np

import finals_mvp

# Seconds between the frames read closely, the seconds read around a frame that only names a player, and how many
# such frames are followed: names also stand on shirts and under interviews.
CLOSE, BESIDE_NAME, NAMES = 2, 20, 12
# Sizes of a frame for the first look, the largest the text reader reads at one size only, and for the closer one.
SMALL, LARGE = (512, 288), (960, 540)


def smaller(frame: np.ndarray, size: tuple[int, int]) -> np.ndarray:
    return cv2.resize(frame, size, interpolation=cv2.INTER_AREA)


class Look:
    """Reads the frames after a final one by one, closely where one names the award or a player, until it is sure."""

    def __init__(self, text, people: list[dict], stretch, kept: str):
        """text: reads the lines of a frame (run_unread.TextReader); stretch: gives the frames of the source from one
        second to another; kept: the folder of the frames to be checked by eye."""
        self.text, self.people, self.stretch, self.kept = text, people, stretch, kept
        self.read: dict[float, list] = {}
        self.names = 0
        self.found: dict | None = None

    def add(self, t: float, frame: np.ndarray) -> bool:
        """Whether the award is settled with this frame."""
        what = finals_mvp.hint(self._lines(frame, SMALL), self.people)
        if what is None or what == "name" and self.names >= NAMES:
            return False
        self.names += what == "name"
        self._closely(t, finals_mvp.AROUND if what == "award" else BESIDE_NAME)
        self.found = self._award()
        # The award was only seen closely: its own surroundings are read too.
        if self.found and not self.found["sure"] and what == "name":
            self._closely(self.found["awardAt"][0], finals_mvp.AROUND)
            self.found = self._award()
        return bool(self.found and self.found["sure"])

    def _lines(self, frame: np.ndarray, size: tuple[int, int]) -> list:
        return finals_mvp.large(self.text.lines(smaller(frame, size)), size[1])

    def _award(self) -> dict | None:
        return finals_mvp.award_of(sorted(self.read.items()), self.people)

    def _closely(self, t: float, around: float) -> None:
        def known(second: float) -> bool:
            return any(abs(second - at) < CLOSE for at in self.read)

        new = [s for s in np.arange(t - around, t + around, CLOSE) if not known(s)]
        if not new:
            return
        for at, frame in self.stretch(float(new[0]), float(new[-1])):
            if known(at):
                continue
            lines = self.read[at] = self._lines(frame, LARGE)
            if finals_mvp.hint(lines, self.people) or finals_mvp.likely([(at, lines)], self.people):
                os.makedirs(self.kept, exist_ok=True)
                cv2.imwrite(os.path.join(self.kept, f"{at:.0f}.jpg"), frame, [cv2.IMWRITE_JPEG_QUALITY, 88])
