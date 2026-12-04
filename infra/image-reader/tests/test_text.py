import unittest
from types import SimpleNamespace

import cv2
import numpy as np

from reader.text import TextLine, TextReader


class TurnedLinesTest(unittest.TestCase):
    def test_tells_lines_written_upwards_in_the_pixels_of_the_picture(self):
        picture = np.zeros((300, 500, 3), np.uint8)
        # A line written upwards along the side of a card, 20 px wide and 120 px high.
        cv2.rectangle(picture, (10, 140), (29, 259), (255, 255, 255), -1)
        reader = TextReader(threads=1)

        def read(gray):
            # Stands in for the OCR models: one line wherever the light is, as the turned picture shows it.
            if gray.shape != (500, 300):
                return []
            ys, xs = np.nonzero(gray)
            return [TextLine("WEIYU", (float(xs.min()), float(ys.min()), float(xs.max() - xs.min() + 1),
                                       float(ys.max() - ys.min() + 1)), 0.9)]

        reader._read = read
        self.assertEqual([(line.text, line.box) for line in reader.lines(picture, turned=True)],
                         [("WEIYU", (10.0, 140.0, 20.0, 120.0))])
        self.assertEqual(reader.lines(picture), [])


class SidesTest(unittest.TestCase):
    def test_reads_at_the_detectors_side_and_at_a_larger_one_and_keeps_a_line_read_twice_once(self):
        class Engine:
            """Stands in for the OCR models: a headline at every side, a small name only at the larger side."""

            long_side = 1024
            sides: list[int] = []

            def __call__(self, gray, turn):
                self.sides.append(self.long_side)
                lines = [SimpleNamespace(text="BURIRAM UNITED", box=(10, 10, 220, 50), conf=0.95)]
                if self.long_side > 1024:
                    lines.append(SimpleNamespace(text="ALMONDP", box=(300, 300, 366, 315), conf=0.99))
                return SimpleNamespace(lines=lines)

        reader = TextReader(threads=1)
        reader._ocr, reader._side = Engine(), 1024
        # Grown at most twice: 600 px wide, read at 1024 and at 1200.
        lines = reader.lines(np.zeros((400, 600, 3), np.uint8))
        self.assertEqual([(line.text, line.box) for line in lines],
                         [("BURIRAM UNITED", (10, 10, 210, 40)), ("ALMONDP", (300, 300, 66, 15))])
        self.assertEqual(reader._ocr.sides, [1024, 1200])

    def test_reads_a_picture_far_smaller_than_the_detectors_side_once(self):
        reader = TextReader(threads=1)
        sides = []
        reader._ocr = lambda gray, turn: sides.append(gray.shape) or SimpleNamespace(lines=[])
        reader._ocr.long_side, reader._side = 1024, 1024
        reader.lines(np.zeros((300, 400, 3), np.uint8))
        self.assertEqual(len(sides), 1)
