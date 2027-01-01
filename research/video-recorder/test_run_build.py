import unittest
from types import SimpleNamespace
from unittest import mock

import board_fit
import grid
import run_build

FRAMES = [(float(t), t) for t in range(20)]
KIT = SimpleNamespace(slots=None)


class LatticeTest(unittest.TestCase):
    """The choice between a known board and the one found from the item icons."""

    def found(self, board, icons, told):
        stays = {"settle": lambda reader, frames, strips: strips, "in_rows": lambda reader, frames, strips: (strips, 0),
                 "in_step": lambda reader, frames, strips: (strips, (0, 0)), "clear_items": lambda *_: 5}
        with mock.patch.multiple(board_fit, **stays), mock.patch.multiple(
                run_build, by_boards=lambda *_: board, by_icons=lambda *_: icons,
                told=lambda kit, frames, strips: told[strips[0].x0]):
            return run_build.lattice(KIT, FRAMES)[1]

    def setUp(self):
        self.board = grid.w26(1920, 1080), "w26"
        self.icons = grid.w26_lead(1920, 1080), "icons"
        self.at = self.board[0][0].x0, self.icons[0][0].x0

    def test_a_board_whose_rows_can_be_read_is_taken_as_it_is(self):
        told = {self.at[0]: (150, 2), self.at[1]: (200, 0)}

        self.assertEqual(self.found(self.board, self.icons, told), "w26")

    def test_a_board_whose_rows_cannot_be_read_gives_way_to_the_icons(self):
        told = {self.at[0]: (40, 30), self.at[1]: (200, 0)}

        self.assertEqual(self.found(self.board, self.icons, told), "icons")

    def test_a_board_that_reads_more_than_the_icons_stays(self):
        told = {self.at[0]: (40, 30), self.at[1]: (10, 50)}

        self.assertEqual(self.found(self.board, self.icons, told), "w26")

    def test_no_board_and_no_icons_find_nothing(self):
        self.assertIsNone(self.found(None, None, {}))


if __name__ == "__main__":
    unittest.main()
