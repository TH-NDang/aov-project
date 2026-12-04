import unittest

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
