import unittest

import cv2
import numpy as np

from slots import SlotReader


def picture(seed):
    """A made-up icon: coloured patches that no other seed shares."""
    patches = np.random.default_rng(seed).integers(0, 255, (6, 6, 3), np.uint8)
    return cv2.cvtColor(cv2.resize(patches, (96, 96), interpolation=cv2.INTER_CUBIC), cv2.COLOR_BGR2BGRA)


class SlotReaderTest(unittest.TestCase):
    def setUp(self):
        self.pictures = {name: picture(k) for k, name in enumerate(("sword", "boots", "orb"))}
        self.reader = SlotReader([{"kind": "item", "id": name, "icons": [name]} for name in self.pictures],
                                 self.pictures, threads=1)

    def frame(self, boxes):
        out = np.full((1080, 1920, 3), 40, np.uint8)
        for (x, y, side), name in zip(boxes, self.pictures):
            out[y:y + side, x:x + side] = cv2.resize(self.pictures[name][:, :, :3], (side, side),
                                                     interpolation=cv2.INTER_AREA)
        return out

    def test_items_are_read_wherever_the_slots_stand(self):
        for boxes in ([(0, 0, 27), (33, 0, 27), (66, 0, 27)], [(651, 877, 27), (684, 877, 27), (1077, 1046, 27)],
                      [(1860, 1050, 27), (1890, 1050, 27), (1893, 600, 27)]):
            with self.subTest(boxes=boxes):
                read = self.reader.read(self.frame(boxes), boxes)

                self.assertEqual([r[0] for r in read], ["sword", "boots", "orb"])
                self.assertTrue(all(r[1] > 0.8 for r in read))


if __name__ == "__main__":
    unittest.main()
