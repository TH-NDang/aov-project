import os
import tempfile
import unittest
from unittest import mock

import cv2
import numpy as np

import slots

SIDE = 30


def icon(seed):
    """A picture of large blots, as unlike one of another seed as two icons are."""
    blots = np.random.default_rng(seed).integers(0, 255, (4, 4, 3), np.uint8)
    return cv2.cvtColor(cv2.resize(blots, (64, 64), interpolation=cv2.INTER_CUBIC), cv2.COLOR_BGR2BGRA)


def frame_with(picture, grey=False):
    """A frame that shows the picture in the slot at (40, 40)."""
    frame = np.full((120, 120, 3), 40, np.uint8)
    shown = cv2.resize(picture[:, :, :3], (SIDE, SIDE), interpolation=cv2.INTER_AREA)
    if grey:
        shown = cv2.cvtColor(cv2.cvtColor(shown, cv2.COLOR_BGR2GRAY), cv2.COLOR_GRAY2BGR)
    frame[40:40 + SIDE, 40:40 + SIDE] = shown
    return frame


class SlotReaderTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        known = mock.patch.object(slots, "LOOKS", folder.name)
        known.start()
        self.addCleanup(known.stop)
        self.known = folder.name

    def reader(self):
        things = [{"kind": "item", "id": name, "icons": [name]} for name in ("axe", "gem", "ring")]
        return slots.SlotReader(things, {"axe": icon(1), "gem": icon(2), "ring": icon(3)}, threads=1)

    def read(self, frame):
        return self.reader().read(frame, [(40, 40, SIDE)])[0]

    def test_a_slot_is_named_by_the_icon_it_shows(self):
        name, score, margin = self.read(frame_with(icon(2)))

        self.assertEqual(name, "gem")
        self.assertGreater(score, 0.8)
        self.assertGreater(margin, 0.12)

    def test_a_slot_shown_grey_is_named_as_well(self):
        self.assertEqual(self.read(frame_with(icon(3), grey=True))[0], "ring")

    def test_an_older_drawing_kept_beside_the_catalogue_names_the_item(self):
        os.makedirs(os.path.join(self.known, "axe"))
        cv2.imwrite(os.path.join(self.known, "axe", "older.png"), icon(9)[:, :, :3])

        name, score, _ = self.read(frame_with(icon(9)))

        self.assertEqual(name, "axe")
        self.assertGreater(score, 0.8)

    def test_an_item_a_little_aside_says_where_it_stands(self):
        name, _, _, x, y, _ = self.reader().placed(frame_with(icon(1)), [(42, 38, SIDE)])[0]

        self.assertEqual(name, "axe")
        self.assertAlmostEqual(x, 40, delta=1)
        self.assertAlmostEqual(y, 40, delta=1)


if __name__ == "__main__":
    unittest.main()
