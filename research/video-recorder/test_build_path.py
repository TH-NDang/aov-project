import unittest
from collections import Counter

import numpy as np

from build_path import LANES, Observation, Row, agreed, bind, held_spans, read_rows, steps_of
from grid import Strip

CATALOG = {
    "boots": {"name": "Boots", "tier": 1, "components": [], "code": "giay-thep"},
    "gem": {"name": "Gem", "tier": 1, "components": [], "code": "gem"},
    "sword": {"name": "Sword", "tier": 1, "components": [], "code": "sword"},
    "swift": {"name": "Swift boots", "tier": 2, "components": ["boots", "gem"], "code": "swift"},
    "guard": {"name": "Guard boots", "tier": 2, "components": ["boots", "gem"], "code": "guard"},
    "blade": {"name": "Blade", "tier": 2, "components": ["sword"], "code": "blade"},
    "great": {"name": "Great blade", "tier": 3, "components": ["blade", "sword"], "code": "great"},
    "orb": {"name": "Jungle orb", "tier": 3, "components": [], "code": "orb"},
}


def seen(*readings):
    return [Observation(float(t), list(items)) for t, items in readings]


def leaning(*shown):
    """One observation every thirty seconds: an item in capitals leans only."""
    return [Observation(30.0 * n, [i] if i.islower() else [], int(i.isupper()), [i.lower()] if i.isupper() else [])
            for n, i in enumerate(shown)]


class AgreedTest(unittest.TestCase):
    def test_slots_that_lean_to_the_item_read_beside_them_count_as_that_item(self):
        seen = agreed(leaning("EYE", "eye", "EYE"))

        self.assertEqual([(o.items, o.unknown, o.leaning) for o in seen], [(["eye"], 0, [])] * 3)

    def test_a_short_stretch_that_only_leans_stays_unclear(self):
        seen = agreed(leaning("EYE", "EYE", "EYE", "EYE", "stars"))

        self.assertEqual([o.items for o in seen], [[], [], [], [], ["stars"]])

    def test_a_long_stretch_that_only_leans_counts(self):
        seen = agreed(leaning(*["EYE"] * 5))

        self.assertEqual([o.items for o in seen], [["eye"]] * 5)

    def test_a_slot_that_leans_to_another_item_ends_the_stretch(self):
        seen = agreed(leaning("eye", "EYE", "STARS", "EYE", "stars"))

        self.assertEqual([o.items for o in seen], [["eye"], [], [], [], ["stars"]])

    def test_the_observations_themselves_stay_as_read(self):
        seen = leaning("EYE", "eye", "EYE")
        agreed(seen)

        self.assertEqual([o.items for o in seen], [[], ["eye"], []])


class HeldSpansTest(unittest.TestCase):
    def test_one_missed_reading_does_not_split_a_run(self):
        spans = held_spans(seen((10, ["sword"]), (20, ["sword"]), (30, []), (40, ["sword"]), (50, ["sword"])))

        self.assertEqual(spans["sword"], [(0, 4)])

    def test_a_long_absence_starts_a_new_run(self):
        spans = held_spans(seen((10, ["sword"]), (20, ["sword"]), (30, []), (40, []), (50, []), (60, ["sword"]),
                                (70, ["sword"])))

        self.assertEqual(spans["sword"], [(0, 1), (5, 6)])

    def test_an_unclear_reading_says_nothing_about_missing_items(self):
        readings = seen((10, ["sword"]), (20, ["sword"]), (30, []), (40, []), (50, []), (60, ["sword"]))
        for o in readings[2:5]:
            o.unknown = 2

        self.assertEqual(held_spans(readings)["sword"], [(0, 5)])


class ReadRowsTest(unittest.TestCase):
    """One row of six slots thirty pixels wide; the reader names an item in every one of them."""

    class Sure:
        def read(self, frame, boxes):
            return [("sword", 0.9, 0.5)] * len(boxes)

    def read(self, frame):
        return read_rows(frame, [Row(Strip(0, 0, 30, 30))], self.Sure())[0]

    def test_a_flat_slot_is_empty_whatever_it_resembles(self):
        frame = np.zeros((30, 180, 3), np.uint8)
        frame[:] = (90, 20, 10)
        frame[:, :30] = np.random.default_rng(1).integers(0, 255, (30, 30, 3))

        self.assertEqual(self.read(frame)[0], ["sword"])


class BindTest(unittest.TestCase):
    """heads: {(side, row): {hero: times seen}}; the hero of a seat is called by its side and lane, as "BLUE TOP"."""

    PEOPLE = [{"side": side, "lane": lane, "heroId": f"{side} {lane}"} for side in ("BLUE", "RED") for lane in LANES]

    def bound(self, heads):
        rows = [Row(Strip(x, 842 + 36 * k, 31, 27, heroes=Counter(heads.get((side, k), {}))))
                for side, x in (("BLUE", 772), ("RED", 963)) for k in range(5)]
        bind(rows, self.PEOPLE)
        return [r.hero for r in rows]

    def test_heads_seen_seldom_but_all_in_lane_order_bind_the_panel(self):
        heads = {("BLUE", 0): {"BLUE TOP": 2}, ("RED", 0): {"RED TOP": 2}, ("RED", 3): {"RED DRAGON": 1}}
        self.assertEqual(self.bound(heads), [p["heroId"] for p in self.PEOPLE])

    def test_one_head_out_of_its_lane_leaves_the_rows_unbound(self):
        heads = {("BLUE", 0): {"BLUE TOP": 2}, ("RED", 0): {"RED TOP": 2}, ("RED", 3): {"RED DRAGON": 1},
                 ("RED", 1): {"RED MID": 1}}
        self.assertEqual(self.bound(heads), [None] * 10)

    def test_a_head_taken_for_one_that_another_row_shows_says_nothing(self):
        heads = {("BLUE", 0): {"RED TOP": 4}, ("BLUE", 1): {"BLUE JUNGLE": 42}, ("BLUE", 2): {"BLUE MID": 2},
                 ("RED", 0): {"RED TOP": 43}, ("RED", 1): {"RED JUNGLE": 2}}
        self.assertEqual(self.bound(heads), [p["heroId"] for p in self.PEOPLE])

    def test_two_heads_say_too_little_about_the_order(self):
        self.assertEqual(self.bound({("BLUE", 0): {"BLUE TOP": 2}, ("RED", 0): {"RED TOP": 2}}), [None] * 10)

    def test_a_team_without_any_head_stays_unbound(self):
        heads = {("BLUE", k): {f"BLUE {LANES[k]}": 2} for k in range(3)}
        self.assertEqual(self.bound(heads), [p["heroId"] for p in self.PEOPLE[:5]] + [None] * 5)

    def test_two_heads_seen_equally_often_say_nothing_about_a_row(self):
        heads = {("BLUE", 0): {"BLUE TOP": 2}, ("RED", 0): {"RED TOP": 2}, ("RED", 3): {"RED DRAGON": 1},
                 ("RED", 4): {"BLUE JUNGLE": 1, "RED SUPPORT": 1}}
        self.assertEqual(self.bound(heads), [p["heroId"] for p in self.PEOPLE])


class StepsTest(unittest.TestCase):
    def test_an_item_read_on_one_frame_only_is_noise(self):
        steps, _ = steps_of(seen((60, []), (70, ["blade"]), (80, []), (90, [])), CATALOG, physical=True)

        self.assertEqual(steps, [])

    def test_an_item_built_from_held_components_names_them(self):
        steps, _ = steps_of(seen((60, ["boots"]), (70, ["boots", "gem"]), (80, ["boots", "gem"]), (90, ["swift"]),
                                 (105, ["swift"])), CATALOG, physical=True)

        self.assertEqual([(s["item"], s.get("from"), s["atSeconds"]) for s in steps], [("swift", ["boots", "gem"], 90)])

    def test_a_tier_three_item_at_the_start_is_a_starting_item(self):
        steps, notes = steps_of(seen((20, ["orb"]), (40, ["orb"]), (60, ["orb", "blade"]), (80, ["orb", "blade"])),
                                CATALOG, physical=True)

        self.assertEqual([s["item"] for s in steps], ["blade"])
        self.assertIn("Jungle orb from 20s is a starting item lookalike", notes)

    def test_an_item_an_emblem_gives_is_bought_only_later_in_the_game(self):
        catalog = dict(CATALOG, frost={"name": "Frost orb", "tier": 3, "components": [], "code": "qua-cau-bang-suong"})

        early, _ = steps_of(seen((200, ["frost"]), (240, ["frost"]), (280, ["frost"])), catalog, physical=True)
        late, _ = steps_of(seen((500, ["frost"]), (540, ["frost"]), (580, ["frost"])), catalog, physical=True)

        self.assertEqual(early, [])
        self.assertEqual([s["item"] for s in late], ["frost"])

    def test_an_item_held_again_after_a_while_is_a_second_purchase(self):
        readings = [(t, ["swift"]) for t in range(100, 301, 20)]
        readings += [(t, ["guard"]) for t in range(320, 501, 20)]
        readings += [(t, ["swift"]) for t in range(520, 701, 20)]

        steps, _ = steps_of(seen(*readings), CATALOG, physical=True)

        self.assertEqual([(s["item"], s["atSeconds"], s.get("replaces")) for s in steps],
                         [("swift", 100, None), ("guard", 320, ["swift"]), ("swift", 520, ["guard"])])

    def test_an_item_gone_with_nothing_bought_after_is_sold(self):
        readings = [(t, ["blade", "swift"]) for t in range(100, 201, 20)]
        readings += [(t, ["swift"]) for t in range(220, 401, 20)]

        steps, _ = steps_of(seen(*readings), CATALOG, physical=True)

        self.assertEqual({s["item"]: s.get("sold", False) for s in steps}, {"blade": True, "swift": False})

    def test_an_item_only_on_the_end_screen_is_the_last_step(self):
        readings = [(t, ["blade", "swift"]) for t in range(100, 201, 20)]

        steps, notes = steps_of(seen(*readings), CATALOG, physical=True, end_items=["great", "swift"],
                                end_complete=True)

        self.assertEqual([(s["item"], s["atSeconds"], s.get("from")) for s in steps],
                         [("blade", 100, None), ("swift", 100, None), ("great", None, ["blade"])])
        self.assertIn("Great blade only on the end screen", notes)


if __name__ == "__main__":
    unittest.main()
