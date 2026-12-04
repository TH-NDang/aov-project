import unittest

from reader import samples
from reader.lanes import LANES, LaneFinder, LaneMark, draw, pair

# Two rows of five cards, as a line-up screen shows two teams: the lane mark at the top of a card, the name at its foot.
CARD_X = (60, 240, 420, 600, 780)
ROWS = ((40, "blue"), (300, "red"))
PLATES = {"blue": (200, 80, 30), "red": (60, 40, 210)}


def line_up(side: int = 30):
    picture = samples.screen(960, 540, 5)
    names = []
    for top, colour in ROWS:
        for x, lane in zip(CARD_X, LANES):
            samples.lane_card(picture, draw(lane, 96), x, top, side, PLATES[colour])
            names.append(((x, top + 170, 100, 18), lane))
    return picture, names


class LaneFinderTest(unittest.TestCase):
    def test_finds_every_lane_mark_on_plates_of_any_colour(self):
        picture, names = line_up()
        marks = LaneFinder().find(picture)
        for top, _ in ROWS:
            for x, lane in zip(CARD_X, LANES):
                at = [m for m in marks if abs(m.box[0] - x) < 6 and abs(m.box[1] - top) < 6]
                self.assertTrue(at, f"no mark found at {x},{top}")
                self.assertEqual(at[0].lane, lane)

    def test_finds_small_marks(self):
        picture = samples.screen(1280, 720, 6)
        for n, lane in enumerate(LANES):
            samples.lane_card(picture, draw(lane, 96), 100 + 120 * n, 600, 15)
        found = {(round(m.box[0] / 10), m.lane) for m in LaneFinder().find(picture) if m.box[1] > 580}
        self.assertEqual(found, {(round((100 + 120 * n) / 10), lane) for n, lane in enumerate(LANES)})


class PairTest(unittest.TestCase):
    def test_keeps_each_name_with_the_mark_of_its_own_card(self):
        picture, names = line_up()
        marks = LaneFinder().find(picture)
        chosen = pair([box for box, _ in names], marks)
        self.assertEqual([marks[c].lane if c is not None else None for c in chosen], [lane for _, lane in names])

    def test_leaves_a_name_far_from_every_mark_without_a_lane(self):
        marks = [LaneMark("TOP", (10, 10, 20, 20), 0.9)]
        self.assertEqual(pair([(12, 40, 80, 16), (600, 400, 80, 16)], marks), [0, None])

    def test_gives_a_mark_to_one_name_only(self):
        marks = [LaneMark("MID", (100, 100, 20, 20), 0.9)]
        self.assertEqual(sorted(pair([(100, 125, 60, 16), (100, 160, 60, 16)], marks), key=str), [0, None])

    def test_does_not_give_a_name_a_weak_mark_only_because_it_lies_closer(self):
        # The card's own mark is far above the name; a jersey stripe that looks a little like a mark lies close to it.
        marks = [LaneMark("MID", (100, 100, 30, 30), 0.85), LaneMark("DRAGON", (110, 210, 30, 30), 0.64)]
        self.assertEqual(pair([(100, 260, 60, 12)], marks), [0])

    def test_does_not_give_a_name_a_mark_of_another_size(self):
        marks = [LaneMark("MID", (100, 100, 30, 30), 0.85), LaneMark("TOP", (100, 230, 14, 14), 0.8)]
        self.assertEqual(pair([(100, 260, 60, 12)], marks), [0])

    def test_takes_the_stronger_of_two_marks_at_about_the_same_distance(self):
        # The mark beside the name reads well; a weaker one a little nearer, above it, is part of the scoreboard.
        marks = [LaneMark("TOP", (0, 760, 19, 19), 0.86), LaneMark("DRAGON", (53, 720, 19, 19), 0.68)]
        self.assertEqual(pair([(47, 761, 93, 20)], marks), [0])
