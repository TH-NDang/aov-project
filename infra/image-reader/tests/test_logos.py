import unittest

import cv2
import numpy as np

from reader import samples
from reader.logos import LogoFinder


def put(picture: np.ndarray, bgra: np.ndarray, x: int, y: int, height: int, plate=None, white: bool = False):
    """Draws a logo at (x, y), `height` pixels high, on a plate of one colour, in its colours or all in white."""
    width = round(bgra.shape[1] * height / bgra.shape[0])
    small = cv2.resize(bgra, (width, height), interpolation=cv2.INTER_AREA).astype(np.float32)
    alpha = small[:, :, 3:] / 255
    colour = np.full_like(small[:, :, :3], 255) if white else small[:, :, :3]
    behind = np.array(plate, np.float32) if plate is not None else picture[y:y + height, x:x + width].astype(np.float32)
    picture[y:y + height, x:x + width] = (colour * alpha + behind * (1 - alpha)).astype(np.uint8)


class LogoFinderTest(unittest.TestCase):
    def setUp(self):
        self.logos = {"a": samples.logo(1), "b": samples.logo(2)}
        self.finder = LogoFinder(list(self.logos.items()))

    def test_finds_a_logo_at_any_size_on_any_plate(self):
        picture = samples.screen(1280, 720, 3)
        put(picture, self.logos["a"], 100, 80, 120, plate=(240, 240, 240))
        put(picture, self.logos["a"], 700, 500, 40, plate=(160, 60, 20))
        found = [(f.id, f.box) for f in self.finder.find(picture)]
        for x, y, height in ((100, 80, 120), (700, 500, 40)):
            at = [i for i, box in found if abs(box[0] - x) < height * 0.2 and abs(box[1] - y) < height * 0.2]
            self.assertEqual(at[:1], ["a"], f"logo at {x},{y} not found: {found}")
        self.assertNotIn("b", [i for i, _ in found])

    def test_finds_a_logo_drawn_all_in_white(self):
        picture = samples.screen(960, 540, 4)
        put(picture, self.logos["b"], 400, 200, 60, plate=(40, 30, 160), white=True)
        found = [(f.id, f.box) for f in self.finder.find(picture)]
        self.assertTrue(any(i == "b" and abs(box[0] - 400) < 12 and abs(box[1] - 200) < 12 for i, box in found),
                        found)

    def test_finds_nothing_in_a_screen_without_the_logos(self):
        self.assertEqual(self.finder.find(samples.screen(960, 540, 7)), [])
