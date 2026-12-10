import unittest

from patches import builds_of, min_tier_of, panel_parts, seat_conflicts, seen_in_play, wrong_record

BY_ID = {"boots": {"name": "Boots", "tier": 2}, "blade": {"name": "Blade", "tier": 3},
         "cloak": {"name": "Cloak", "tier": 2}, "flicker": {"name": "Flicker"},
         "ember": {"name": "Ember", "tier": 3, "branch": "fire"}}
PANEL = {"players": [{"side": "RED", "heroId": "h1", "playerId": "p1"}, {"side": "RED", "heroId": "h2", "playerId": "p2"}],
         "spells": [{"side": "RED", "heroId": "h1", "id": "flicker"}],
         "emblems": [{"side": "RED", "heroId": "h1", "id": "ember"}]}


def recorded(side, hero):
    return {"id": hero, "name": hero.upper()}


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


class PanelPartsTest(unittest.TestCase):
    def test_the_panel_seats_only_heroes_the_pick_cards_did_not(self):
        parts = panel_parts(PANEL, False, recorded, BY_ID, {("RED", "h1")})

        self.assertEqual(parts, {"players": [{"side": "RED", "heroId": "h2", "playerId": "p2",
                                              "hero": {"id": "h2", "name": "H2"}}]})

    def test_spells_and_emblems_are_kept_with_the_emblem_branch(self):
        parts = panel_parts(PANEL, True, recorded, BY_ID, set())

        self.assertEqual(parts["spells"][0]["spell"], {"id": "flicker", "name": "Flicker"})
        self.assertEqual((parts["enchantments"][0]["enchantment"], parts["enchantments"][0]["branchCode"]),
                         ({"id": "ember", "name": "Ember"}, "fire"))


class SeatConflictsTest(unittest.TestCase):
    def test_a_seat_the_record_gives_another_player_is_listed(self):
        record = {"sides": [{"side": "RED", "participants": [{"hero": {"id": "h1"}, "playerId": "p9"},
                                                             {"hero": {"id": "h2"}, "playerId": "p2"},
                                                             {"hero": {"id": "h3"}}]}]}
        read = [{"side": "RED", "heroId": h, "playerId": p} for h, p in (("h1", "p1"), ("h2", "p2"), ("h3", "p3"))]

        self.assertEqual(seat_conflicts(record, read), [{"side": "RED", "heroId": "h1", "recorded": "p9",
                                                         "read": "p1"}])


def picked(*heroes):
    half = len(heroes) // 2
    return {"sides": [{"side": "BLUE", "participants": [{"hero": {"id": h}} for h in heroes[:half]]},
                      {"side": "RED", "participants": [{"hero": {"id": h}} for h in heroes[half:]]}]}


def cards(*heroes):
    return [{"side": "BLUE", "hero": h} for h in heroes]


class WrongRecordTest(unittest.TestCase):
    def test_cards_showing_mostly_heroes_the_record_does_not_pick_mean_another_game(self):
        record = picked("a", "b", "c", "d", "e", "f", "g", "h", "i", "j")

        self.assertEqual(wrong_record(cards("a", "b", "c", "x", "y", "z", "w", "v"), record), (True, 8, 3))

    def test_the_record_s_heroes_on_the_other_side_still_count(self):
        record = picked("a", "b", "c", "d", "e", "f", "g", "h", "i", "j")

        self.assertFalse(wrong_record(cards("f", "g", "h", "i", "j", "a"), record)[0])

    def test_a_few_heroes_read_say_nothing(self):
        self.assertFalse(wrong_record(cards("x", "y", "z"), picked("a", "b"))[0])

    def test_players_seen_on_the_record_s_heroes_in_play_mean_the_game_is_the_record_s(self):
        players = [{"side": "BLUE", "heroId": hero, "playerId": f"player-{hero}"} for hero in "abcdef"]

        self.assertTrue(seen_in_play({"players": players}))

    def test_a_hero_seen_twice_in_play_counts_once(self):
        players = [{"side": "BLUE", "heroId": hero, "playerId": f"player-{hero}"} for hero in "abcdee"]

        self.assertFalse(seen_in_play({"players": players}))


if __name__ == "__main__":
    unittest.main()
