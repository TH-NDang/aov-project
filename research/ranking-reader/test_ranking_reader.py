"""The reader on two pictures of the phone and on made-up readings; no capture from the private bucket is needed."""

import json
import unittest
from datetime import date
from pathlib import Path

import numpy as np

import board
import read_run
from board import Number
from read_run import Faces, Picture, Reading, Roles

FIXTURES = Path(__file__).resolve().parent / "fixtures"


def reading(text: str, distance: float = 0.1, page: int = 1) -> Reading:
    return Reading(Number(text, (0, 0, 10, 10), distance), Picture(Path(f"a-page-{page}.png"), "RATES", page))


class BoardTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.glyphs = board.Glyphs.load()
        cls.faces = Faces.load()
        cls.roles = Roles.load("VN")

    def rows(self, name: str, region: str = "VN"):
        rows = board.read_board(board.load(FIXTURES / name), self.glyphs)
        roles = self.roles if region == "VN" else Roles.load(region)
        named = [(self.faces.find(row.face, roles.read(row.role))[0], row) for row in rows if row.face is not None]
        return [(code, [number.text for number in row.numbers]) for code, row in named]

    def test_rates_leave_out_the_faded_row_and_the_portraits_beside_them(self):
        self.assertEqual(
            self.rows("rates.jpg"),
            [
                ("yan", ["T4", "47,18%", "2,89%", "0,10%"]),
                ("teeri", ["T4", "49,69%", "2,36%", "0,10%"]),
                ("ming", ["T4", "51,03%", "0,66%", "0,10%"]),
                ("flowborn-mage", ["T4", "53,30%", "1,11%", "1,14%"]),
            ],
        )

    def test_figures_beside_a_floating_button(self):
        rows = self.rows("figures.jpg")
        self.assertEqual([code for code, _ in rows], ["preyta", "erin", "yue", "flowborn-mage", "heino"])
        self.assertEqual(rows[0][1], ["130.189,10", "4,63", "669,37", "12.387,69", "7,63"])
        self.assertEqual(rows[4][1], ["118.335,94", "2,89", "626,23", "27.878,33", "7,41"])

    def test_figures_under_a_button_left_of_the_columns(self):
        rows = dict(self.rows("figures-button.jpg"))
        self.assertEqual(rows["astrid"], ["82.399,25", "6,15", "676,94", "14.936,94", "5,82"])
        self.assertEqual(rows["aoi"], ["80.835,96", "6,86", "685,45", "14.455,25", "5,07"])

    def test_first_row_under_titles_of_one_line(self):
        rows = self.rows("rates-th.jpg", "TH")
        self.assertEqual([code for code, _ in rows], ["violet", "hayate", "elsu", "florentino", "yue"])
        self.assertEqual(rows[0][1], ["T0", "49.44%", "23.40%", "0.52%"])

    def test_marks_are_written_as_the_region_writes_them(self):
        rows = dict(self.rows("figures-th.jpg", "TH"))
        self.assertEqual(rows["erin"], ["113,571.20", "4.74", "655.79", "14,577.58", "7.26"])

    def test_bars_that_are_all_full(self):
        rows = dict(self.rows("rates-id.jpg", "ID"))
        self.assertEqual(list(rows), ["yan", "ming", "dyadia", "flowborn-mage"])
        self.assertEqual(rows["flowborn-mage"], ["T4", "47,87%", "3,24%", "0,70%"])

    def test_page_moved_sideways_reads_the_same(self):
        picture = board.load(FIXTURES / "rates.jpg")
        moved = np.roll(picture, 40, axis=1)
        first = board.read_board(picture, self.glyphs)
        second = board.read_board(moved, self.glyphs)
        self.assertEqual(
            [[n.text for n in row.numbers] for row in first], [[n.text for n in row.numbers] for row in second]
        )
        self.assertEqual(board.portrait_left(moved) - board.portrait_left(picture), 40)

    def test_unknown_portrait_is_not_guessed(self):
        size = board.FACE_SIZE
        self.assertIsNone(self.faces.find(np.full((size, size, 3), 0.5, np.float32), "MAGE")[0])

    def test_every_portrait_is_its_own_nearest(self):
        for code, face in zip(self.faces.codes, self.faces.faces):
            self.assertEqual(self.faces.find(face, read_run.FORMS.get(code, "TANK"))[0], code)


class NumberTest(unittest.TestCase):
    def test_both_ways_of_writing_a_number(self):
        self.assertEqual(read_run.number_of("DAMAGE_DEALT", "130.189,10"), 130189.10)
        self.assertEqual(read_run.number_of("DAMAGE_DEALT", "130,189.10"), 130189.10)
        self.assertEqual(read_run.number_of("WIN_RATE", "49.42%"), 49.42)
        self.assertEqual(read_run.number_of("KILLS", "4,63"), 4.63)

    def test_text_that_is_no_number_of_its_column(self):
        for metric, text in [("WIN_RATE", "49,42"), ("KILLS", "4,63%"), ("GOLD", "1.234.50"), ("GOLD", "669,3")]:
            self.assertIsNone(read_run.number_of(metric, text), text)
        self.assertFalse(read_run.fits("WIN_RATE", "149,42%"))


class SettleTest(unittest.TestCase):
    def test_one_slip_among_agreeing_pictures(self):
        readings = [reading("49,42%"), reading("49,42%", page=2), reading("48,42%", page=3)]
        kept, doubt = read_run.settle("WIN_RATE", readings)
        self.assertEqual((kept.number.text, doubt), ("49,42%", None))

    def test_pictures_that_disagree_wait_for_review(self):
        _, doubt = read_run.settle("WIN_RATE", [reading("49,42%"), reading("48,42%", page=2)])
        self.assertIn("48,42%", doubt)

    def test_unsure_glyph_waits_for_review(self):
        self.assertIsNotNone(read_run.settle("WIN_RATE", [reading("49,42%", distance=0.4)])[1])

    def test_nothing_read(self):
        value = read_run.value_of("GOLD", [], {})
        self.assertTrue(value["needsReview"])
        self.assertIsNone(value["source"])


class ChecksTest(unittest.TestCase):
    @staticmethod
    def entry(code, win, pick, damage=None, place=None):
        numbers = {"WIN_RATE": win, "PICK_RATE": pick, "DAMAGE_DEALT": damage}
        values = [{"metric": metric, "number": number} for metric, number in numbers.items()]
        return {"heroCode": code, "figuresPosition": place, "values": values}

    def test_a_whole_board_passes(self):
        entries = [self.entry(f"h{i}", 50, 10, 1000 - i, i + 1) for i in range(100)]
        self.assertEqual(read_run.checks(entries), [])

    def test_missing_heroes_and_a_wrong_order_are_reported(self):
        entries = [self.entry("a", 50, 10, 900, 1), self.entry("b", 60, 10, 950, 2)]
        self.assertEqual(len(read_run.checks(entries)), 3)


class PeriodTest(unittest.TestCase):
    def test_a_board_sums_up_the_seven_days_before_its_own(self):
        self.assertEqual(read_run.period_before(date(2026, 12, 20)), "13/12/2026 đến 19/12/2026")


class StoredFilesTest(unittest.TestCase):
    def test_stored_codes_are_unique(self):
        codes = json.loads(read_run.FACES.with_suffix(".json").read_text(encoding="utf-8"))
        self.assertEqual(len(codes), len(set(codes)))


if __name__ == "__main__":
    unittest.main()
