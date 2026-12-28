import unittest

import grid


class AroundTest(unittest.TestCase):
    def test_the_part_holds_every_box_with_room_to_search(self):
        boxes = [(651.5, 877.0, 27.0), (1077.2, 1046.4, 28.5)]

        left, top, right, bottom = grid.around(boxes)

        for x, y, side in boxes:
            self.assertGreaterEqual(x - left, grid.AROUND)
            self.assertGreaterEqual(y - top, grid.AROUND)
            self.assertGreaterEqual(right - x - side, grid.AROUND)
            self.assertGreaterEqual(bottom - y - side, grid.AROUND)

    def test_the_part_starts_at_multiples_of_sixteen(self):
        for x in range(200, 240, 7):
            with self.subTest(x=x):
                left, top, _, _ = grid.around([(x, x + 3, 27)])

                self.assertEqual((left % 16, top % 16), (0, 0))

    def test_a_box_at_the_corner_starts_at_the_frame(self):
        self.assertEqual(grid.around([(3, 0, 27)])[:2], (0, 0))


if __name__ == "__main__":
    unittest.main()
