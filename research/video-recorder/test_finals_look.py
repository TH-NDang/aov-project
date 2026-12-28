import tempfile
import unittest
from types import SimpleNamespace

import numpy as np

import finals_look

PEOPLE = [{"id": "sry", "name": "SRY", "names": []}, {"id": "deawwy", "name": "Deawwy", "names": []}]


class Broadcast:
    """A broadcast that shows texts from one second to another; a frame carries its second in its colour."""

    def __init__(self, *shown):
        self.shown, self.read = shown, []

    def frame(self, second):
        return np.full((540, 960, 3), (second // 100, second % 100, 0), np.uint8)

    def stretch(self, start, stop):
        self.read.append((start, stop))
        return [(float(t), self.frame(t)) for t in np.arange(start, stop + 1, 2)]

    def lines(self, frame):
        second = int(frame[0, 0, 0]) * 100 + int(frame[0, 0, 1])
        texts = [text for text, first, last in self.shown if first <= second <= last]
        return [SimpleNamespace(text=text, box=(100, 90 * k, 200, 40), confidence=0.9) for k, text in enumerate(texts)]


class LookTest(unittest.TestCase):
    def look(self, broadcast):
        kept = tempfile.TemporaryDirectory()
        self.addCleanup(kept.cleanup)
        return finals_look.Look(broadcast, PEOPLE, broadcast.stretch, kept.name)

    def test_the_caption_of_the_award_ends_the_search(self):
        broadcast = Broadcast(("FINAL MVP", 100, 107), ("SRY", 100, 107))
        look = self.look(broadcast)
        self.assertFalse(look.add(50, broadcast.frame(50)))
        self.assertTrue(look.add(105, broadcast.frame(105)))
        self.assertEqual(look.found["playerId"], "sry")

    def test_a_caption_between_two_key_frames_is_found_from_the_name_seen_later(self):
        broadcast = Broadcast(("FINALS MVP", 100, 104), ("SRY", 100, 104), ("SRY", 112, 118))
        look = self.look(broadcast)
        self.assertFalse(look.add(98, broadcast.frame(98)))
        self.assertTrue(look.add(115, broadcast.frame(115)))
        self.assertEqual(look.found["playerId"], "sry")

    def test_no_more_than_some_frames_that_only_name_a_player_are_followed(self):
        broadcast = Broadcast(("SRY", 0, 10000))
        look = self.look(broadcast)
        for second in range(0, 5000, 100):
            look.add(second, broadcast.frame(second))
        self.assertEqual(len(broadcast.read), finals_look.NAMES)


if __name__ == "__main__":
    unittest.main()
