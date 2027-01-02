import unittest

import numpy as np

from kill_score import BAR, DIGITS, LOOKS, TIGHT, cut, number, seconds, with_slashed


def bar_part(colour, value, ground=(60, 50, 40)):
    """A cut of the game's own bar with this number in the team's colour."""
    _, x0, x1, y0, y1 = next(p for p in LOOKS["versus"] if p[0] == colour)
    picture = np.full((y1 - y0, x1 - x0, 3), ground, np.float32)
    ink = np.array((235, 160, 40) if colour == "BLUE" else (40, 50, 225), np.float32)
    drawn = [DIGITS[(colour, int(d))] for d in str(value)]
    x = (x1 - x0 - 13 * (len(drawn) - 1)) // 2
    for digit in drawn:
        h, w = digit.shape
        left = x - w // 2
        part = picture[3:3 + h, left:left + w]
        part += (digit[..., None] / 15) * (ink - part)
        x += 13
    return picture.astype(np.uint8)


class NumberTest(unittest.TestCase):
    def test_reads_every_digit_of_both_teams(self):
        for colour in ("BLUE", "RED"):
            for value in range(10):
                read = number(bar_part(colour, value), colour)
                self.assertEqual(min(read, key=read.get), value, (colour, value, read))

    def test_reads_two_digits(self):
        for value in (10, 14, 23):
            read = number(bar_part("RED", value), "RED")
            self.assertEqual(min(read, key=read.get), value, read)

    def test_the_counters_beside_the_kills_have_digits_of_their_own(self):
        for value in range(10):
            drawn = DIGITS[("LIGHT", value)].astype(np.float32)
            part = np.full((30, 30, 3), 40, np.float32)
            h, w = drawn.shape
            part[1:1 + h, 6:6 + w] += (drawn / drawn.max() * 190)[..., None]
            read = number(part.astype(np.uint8), "LIGHT")
            self.assertEqual(min(read, key=read.get), value, read)

    def test_an_empty_bar_shows_nothing(self):
        self.assertEqual(number(np.full((38, 56, 3), 50, np.uint8), "BLUE"), {})


class TextTest(unittest.TestCase):
    def test_a_clock_alone_may_lose_its_colon(self):
        self.assertEqual([seconds(t, TIGHT) for t in ("14:16", "1416", "18.02", "3-3", "12:75")],
                         [856, 856, 1082, None, None])

    def test_a_struck_zero_reads_as_six_or_eight(self):
        self.assertEqual({k: round(v, 2) for k, v in with_slashed("16", 1.0).items()}, {16: 0.0, 10: 0.3})
        self.assertEqual(list(with_slashed("7", 1.0)), [7])


class CutTest(unittest.TestCase):
    def test_a_cut_beyond_the_bar_is_black_there(self):
        bar = np.full((BAR[3], BAR[2], 3), 200, np.uint8)

        part = cut(bar, BAR[0] - 10, BAR[0] + 10, -5, 5)

        self.assertEqual((part.shape, part[0, 15, 0], part[7, 5, 0], part[7, 15, 0]), ((10, 20, 3), 0, 0, 200))


if __name__ == "__main__":
    unittest.main()
