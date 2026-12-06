import unittest

from patches import builds_of, min_tier_of

BY_ID = {"boots": {"name": "Boots", "tier": 2}, "blade": {"name": "Blade", "tier": 3},
         "cloak": {"name": "Cloak", "tier": 2}}


def result(*items):
    return {"status": "OK", "rows": [{"side": "BLUE", "heroId": "h1",
                                      "steps": [{"item": i, "role": "BUY", "atSeconds": 60 * k}
                                                for k, i in enumerate(items, 1)]}]}


class BuildsOfTest(unittest.TestCase):
    def test_tier_2_items_are_steps_by_default(self):
        builds = builds_of(result("boots", "blade"), BY_ID)

        self.assertEqual([s["item"]["id"] for s in builds[0]["steps"]], ["boots", "blade"])

    def test_a_game_before_2026_keeps_its_tier_3_items_only(self):
        builds = builds_of(result("boots", "blade"), BY_ID, min_tier_of("Old Cup", {"Old Cup": 2024}))

        self.assertEqual([s["item"]["id"] for s in builds[0]["steps"]], ["blade"])

    def test_a_row_with_no_tier_3_item_has_no_build_before_2026(self):
        self.assertEqual(builds_of(result("boots", "cloak"), BY_ID, 3), [])

    def test_a_game_before_2021_has_no_build(self):
        self.assertEqual(builds_of(result("boots", "blade"), BY_ID, min_tier_of("Older Cup", {"Older Cup": 2020})), [])

    def test_a_tournament_of_unknown_year_keeps_tier_2_items(self):
        self.assertEqual(min_tier_of("Unknown", {}), 2)
        self.assertEqual(min_tier_of("New Cup", {"New Cup": 2026}), 2)


if __name__ == "__main__":
    unittest.main()
