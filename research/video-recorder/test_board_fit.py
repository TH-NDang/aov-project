import unittest
from dataclasses import replace

import board_fit
import grid

NOTHING = ("none", 0.2, 0.0)


class Board:
    """Reads an item in every slot whose box lies within two pixels of a slot of the true board, on the frames that
    show it."""

    def __init__(self, strips, shown=lambda frame: True, empty=()):
        self.slots = [b for k, s in enumerate(strips) if k not in empty for b in s.boxes()]
        self.shown = shown

    def read(self, frame, boxes):
        return [("item", 0.8, 0.3) if self.shown(frame) and any(
            abs(x - a) <= 2 and abs(y - b) <= 2 for a, b, _ in self.slots) else NOTHING for x, y, _ in boxes]

    def placed(self, frame, boxes, reach=1.0):
        out = []
        for x, y, side in boxes:
            near = [b for b in self.slots if abs(x - b[0]) <= 4 and abs(y - b[1]) <= 4]
            out.append(("item", 0.8, 0.3, *near[0]) if near else (*NOTHING, x, y, side))
        return out


def frames(n=60):
    return [(float(t), t) for t in range(n)]


def boards():
    return [("native", grid.native(1920, 1080)), ("w26", grid.w26(1920, 1080))]


class FitTest(unittest.TestCase):
    def test_a_board_a_few_pixels_lower_is_met(self):
        true = board_fit.moved(grid.w26(1920, 1080), dy=4)

        strips, name = board_fit.fit(Board(true), frames(), boards())

        self.assertEqual(name, "w26")
        self.assertTrue(all(abs(a.y - b.y) <= 2 and abs(a.x0 - b.x0) <= 2 for a, b in zip(strips, true)))

    def test_each_column_moves_by_itself(self):
        known = grid.w26(1920, 1080)
        true = board_fit.moved(known[:5], dx=-3) + board_fit.moved(known[5:], dx=3)
        near = Board(true)
        near.slots += Board(board_fit.moved(known[:2], dx=-1) + board_fit.moved(known[5:7], dx=1)).slots

        strips, _ = board_fit.fit(near, frames(), boards())

        self.assertEqual([round(s.x0 - k.x0) for s, k in zip(strips, known)], [-2] * 5 + [2] * 5)

    def test_a_board_shown_only_now_and_then_is_met(self):
        true = grid.w26(1920, 1080)

        found = board_fit.fit(Board(true, shown=lambda frame: frame in (31, 47)), frames(), boards())

        self.assertEqual(found[1], "w26")

    def test_a_board_shown_in_the_early_game_alone_is_met(self):
        true = grid.w26(1920, 1080)

        found = board_fit.fit(Board(true, shown=lambda frame: frame in (12, 14)), frames(), boards())

        self.assertEqual(found[1], "w26")

    def test_the_observer_panel_is_told_apart_from_its_other_sizes(self):
        sizes = grid.native_sizes(1920, 1080)
        for name, true in sizes:
            with self.subTest(name):
                self.assertEqual(board_fit.fit(Board(true), frames(), boards() + sizes)[1], name)

    def test_no_board_gives_nothing(self):
        self.assertIsNone(board_fit.fit(Board([]), frames(), boards()))

    def test_the_portrait_moves_with_its_strip(self):
        strips = board_fit.moved(grid.aic26(1920, 1080), 2, -3)

        self.assertEqual(strips[0].portrait, (884.0, 875.0, 32.0))


class SettleTest(unittest.TestCase):
    def test_the_strips_go_to_where_the_items_stand(self):
        known = grid.w26(1920, 1080)
        true = [replace(s, x0=s.x0 + 2.4, y=s.y - 1.6, pitch=s.pitch + 0.3) for s in known]

        strips = board_fit.settle(Board(true), [0], known)

        for got, want in zip(strips, true):
            self.assertAlmostEqual(got.x0, want.x0, delta=0.5)
            self.assertAlmostEqual(got.y, want.y, delta=1)
            self.assertAlmostEqual(got.pitch, want.pitch, delta=0.1)

    def test_each_team_keeps_its_own_spacing(self):
        known = grid.w26(1920, 1080)
        true = [replace(s, pitch=s.pitch + (1.2 if k < 5 else -0.3)) for k, s in enumerate(known)]

        strips = board_fit.settle(Board(true), [0], known)

        self.assertAlmostEqual(strips[0].pitch, true[0].pitch, delta=0.1)
        self.assertAlmostEqual(strips[5].pitch, true[5].pitch, delta=0.1)

    def test_too_few_items_leave_the_strips_where_they_are(self):
        known = grid.w26(1920, 1080)

        self.assertIs(board_fit.settle(Board(known[:1]), [0], known), known)


class WholeStepsTest(unittest.TestCase):
    """The board repeats itself, so strips a whole slot or row off still read items."""

    def setUp(self):
        self.true = grid.native(1920, 1080)
        self.row = self.true[1].y - self.true[0].y

    def test_strips_two_rows_low_go_up(self):
        strips, rows = board_fit.in_rows(Board(self.true), [0], board_fit.moved(self.true, dy=2 * self.row))

        self.assertEqual(rows, -2)
        self.assertAlmostEqual(strips[0].y, self.true[0].y)

    def test_strips_one_row_high_go_down(self):
        strips, rows = board_fit.in_rows(Board(self.true), [0], board_fit.moved(self.true, dy=-self.row))

        self.assertEqual(rows, 1)
        self.assertAlmostEqual(strips[0].y, self.true[0].y)

    def test_a_title_below_the_board_does_not_draw_it_down(self):
        below = [replace(s, y=s.y + 5 * self.row) for s in (self.true[0], self.true[5])]
        letters = Board(self.true)
        letters.slots += [b for s in below for b in s.boxes()[1:5]]

        self.assertEqual(board_fit.in_rows(letters, [0], self.true), (self.true, 0))

    def test_a_team_one_slot_right_goes_back_by_itself(self):
        aside = board_fit.moved(self.true[:5], dx=self.true[0].pitch) + self.true[5:]

        strips, moves = board_fit.in_step(Board(self.true), [0], aside)

        self.assertEqual(moves, (-1, 0))
        self.assertAlmostEqual(strips[0].x0, self.true[0].x0)

    def test_marks_beside_a_board_do_not_draw_it_aside(self):
        board = Board(self.true)
        board.slots = [b for s in self.true for b in s.boxes()[3:]]
        board.slots += [(s.x0 - s.pitch, s.y, s.side) for s in self.true[:4]]

        self.assertEqual(board_fit.in_step(board, [0], self.true), (self.true, (0, 0)))

    def test_strips_on_the_board_stay(self):
        board = Board(self.true)

        self.assertEqual(board_fit.in_rows(board, [0], self.true), (self.true, 0))
        self.assertEqual(board_fit.in_step(board, [0], self.true), (self.true, (0, 0)))


if __name__ == "__main__":
    unittest.main()
