import unittest

from build_path import Observation, held_spans, steps_of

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
