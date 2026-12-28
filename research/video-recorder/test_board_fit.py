import unittest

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


def frames(n=60):
    return [(float(t), t) for t in range(n)]


def boards():
    return [("native", grid.native(1920, 1080)), ("w26", grid.w26(1920, 1080))]


def tried(how, items, rows, both=True):
    return board_fit.Tried(both, rows >= 25, items, rows, how, [])


class ChoiceTest(unittest.TestCase):
    def test_a_lattice_that_reads_the_most_items_and_both_teams_is_taken_at_once(self):
        self.assertEqual(board_fit.at_once([tried("w26", 90, 50), tried("native", 160, 55)]).how, "native")

    def test_a_lattice_that_meets_one_column_only_is_not_taken_at_once(self):
        self.assertIsNone(board_fit.at_once([tried("w26", 90, 30, both=False), tried("native", 20, 26)]))

    def test_no_other_is_taken_at_once_while_the_most_items_stand_in_too_few_rows(self):
        self.assertIsNone(board_fit.at_once([tried("w26", 90, 20, both=False), tried("native", 60, 40)]))

    def test_the_best_reads_both_teams_before_it_reads_more_items(self):
        one_team = tried("w26", 120, 40, both=False)
        self.assertEqual(board_fit.best([one_team, tried("icons", 90, 50)]).how, "icons")
        self.assertEqual(board_fit.best([one_team, tried("icons", 90, 20, both=False)]).how, "w26")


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


if __name__ == "__main__":
    unittest.main()
