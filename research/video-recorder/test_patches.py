import unittest

from patches import (builds_of, checked_by_panel, draft_fills, loadout_parts, min_tier_of, panel_parts,
                     read_again, seat_conflicts, seen_in_play, stats_parts, wrong_record)

BY_ID = {"boots": {"name": "Boots", "tier": 2}, "blade": {"name": "Blade", "tier": 3},
         "cloak": {"name": "Cloak", "tier": 2}, "flicker": {"name": "Flicker"},
         "ember": {"name": "Ember", "tier": 3, "branch": "fire"}}
PANEL = {"players": [{"side": "RED", "heroId": "h1", "playerId": "p1"},
                     {"side": "RED", "heroId": "h2", "playerId": "p2"}],
         "spells": [{"side": "RED", "heroId": "h1", "id": "flicker"}],
         "emblems": [{"side": "RED", "heroId": "h1", "id": "ember"}]}


def recorded(side, hero):
    return {"id": hero, "name": hero.upper()}


def result(*items):
    return {"status": "OK", "rows": [{"side": "BLUE", "heroId": "h1",
                                      "steps": [{"item": i, "role": "BUY", "atSeconds": 60 * k}
                                                for k, i in enumerate(items, 1)]}]}


class ReadAgainTest(unittest.TestCase):
    def test_only_what_an_earlier_reading_gave_otherwise_is_a_better_one(self):
        fights, more, taken = [{"id": "auto-1"}], [{"id": "auto-1"}, {"id": "auto-2"}], [{"id": "auto-o1"}]
        told = [{"fights": [], "objectives": taken}, {"fights": fights, "objectives": taken}]

        self.assertEqual(read_again({"fights": more, "objectives": taken, "told": told}),
                         {"fights": {"told": [fights], "now": more}})
        self.assertEqual(read_again({"fights": [], "objectives": taken, "told": told}), {})
        self.assertEqual(read_again({"fights": fights}), {})


class BuildsOfTest(unittest.TestCase):
    def test_tier_2_items_are_steps_by_default(self):
        builds = builds_of(result("boots", "blade"), BY_ID)

        self.assertEqual([s["item"]["id"] for s in builds[0]["steps"]], ["boots", "blade"])

    def test_a_game_before_2026_keeps_its_tier_3_items_only(self):
        builds = builds_of(result("boots", "blade"), BY_ID, min_tier_of("Old Cup", {"Old Cup": 2024}))

        self.assertEqual([s["item"]["id"] for s in builds[0]["steps"]], ["blade"])

    def test_a_part_below_tier_2_is_left_out_of_the_step_it_grew_into(self):
        by_id = dict(BY_ID, ring={"name": "Ring", "tier": 1})
        read = result("blade")
        read["rows"][0]["steps"][0]["from"] = ["ring", "boots"]
        builds = builds_of(read, by_id)

        self.assertEqual(builds[0]["steps"][0]["from"], [{"id": "boots", "name": "Boots"}])

    def test_an_item_an_emblem_gave_is_no_step(self):
        by_id = dict(BY_ID, frost={"name": "Frost orb", "tier": 3, "code": "qua-cau-bang-suong"})
        builds = builds_of(result("boots", "frost", "blade"), by_id)

        self.assertEqual([s["item"]["id"] for s in builds[0]["steps"]], ["boots", "blade"])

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


class LoadoutPartsTest(unittest.TestCase):
    def test_ten_arcana_of_each_colour_are_a_whole_page(self):
        pages = [{"id": i, "count": n, "color": c} for i, n, c in (("blade", 9, "RED"), ("boots", 1, "RED"),
                                                                   ("cloak", 10, "GREEN"), ("ember", 10, "PURPLE"))]
        parts = loadout_parts([{"side": "RED", "heroId": "h1", "emblems": None, "arcana": pages}], recorded, BY_ID)

        self.assertEqual(list(parts), ["arcana"])
        self.assertTrue(parts["arcana"][0]["complete"])
        self.assertEqual(parts["arcana"][0]["entries"][0], {"selection": {"id": "blade", "name": "Blade"}, "count": 9,
                                                            "color": "RED"})

    def test_a_colour_not_read_leaves_the_arcana_incomplete(self):
        pages = [{"id": "blade", "count": 10, "color": "RED"}]
        parts = loadout_parts([{"side": "RED", "heroId": "h1", "emblems": None, "arcana": pages}], recorded, BY_ID)

        self.assertFalse(parts["arcana"][0]["complete"])

    def test_emblems_fewer_than_five_are_incomplete(self):
        emblems = [{"id": "ember", "tier": 3, "branchCode": "fire", "primary": True}]
        parts = loadout_parts([{"side": "RED", "heroId": "h1", "emblems": emblems, "arcana": None}], recorded, BY_ID)

        self.assertFalse(parts["enchantments"][0]["complete"])
        self.assertEqual(parts["enchantments"][0]["entries"][0]["selection"], {"id": "ember", "name": "Ember"})


class StatsPartsTest(unittest.TestCase):
    def test_the_numbers_read_fill_each_side_and_player_and_those_not_read_stay_out(self):
        reading = {"sides": {"BLUE": {"kills": 8, "gold": 47942, "bosses": None}, "RED": {"kills": None}},
                   "players": [{"side": "BLUE", "playerId": "p1", "name": "ADONIS", "kills": 0, "deaths": 3,
                                "assists": 4, "damageDealt": 27000, "damageTaken": None},
                               {"side": "RED", "playerId": "p2", "name": "ZET", "kills": None, "deaths": None,
                                "assists": None, "damageDealt": None, "damageTaken": None}]}

        parts = stats_parts(reading)

        self.assertEqual(parts["sideStats"], [{"side": "BLUE", "stats": {"kills": 8, "gold": 47942}}])
        self.assertEqual(parts["playerStats"], [{"side": "BLUE", "playerId": "p1",
                                                 "stats": {"kills": 0, "deaths": 3, "assists": 4,
                                                           "damageDealt": 27000}}])

    def test_a_screen_not_found_fills_nothing(self):
        self.assertEqual(stats_parts({"frames": 0, "sides": {}, "players": []}), {})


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



def seated(*pairs):
    return [{"side": "BLUE", "heroId": hero, "playerId": player} for hero, player in pairs]


class CheckedByPanelTest(unittest.TestCase):
    def test_cards_the_panel_agrees_with_are_kept(self):
        cards = seated(("a", "p1"), ("b", "p2"), ("c", "p3"))

        self.assertEqual(checked_by_panel(cards, {"players": seated(("a", "p1"), ("b", "p2"))}), cards)

    def test_a_card_the_panel_gives_another_player_is_left_out(self):
        cards = seated(("a", "p1"), ("b", "p2"), ("c", "p3"))
        panel = {"players": seated(("a", "p1"), ("b", "p2"), ("c", "p9"))}

        self.assertEqual(checked_by_panel(cards, panel), seated(("a", "p1"), ("b", "p2")))

    def test_cards_a_card_off_are_all_left_out(self):
        cards = seated(("a", "p2"), ("b", "p3"), ("c", "p4"), ("d", "p4"))
        panel = {"players": seated(("a", "p1"), ("b", "p2"), ("c", "p3"), ("d", "p4"))}

        self.assertEqual(checked_by_panel(cards, panel), [])

    def test_cards_stand_without_a_panel(self):
        cards = seated(("a", "p1"))

        self.assertEqual(checked_by_panel(cards, {}), cards)


def turns(*heroes):
    kinds = [("BAN", "BLUE"), ("BAN", "RED"), ("PICK", "BLUE"), ("PICK", "RED")]
    return [{"order": n + 1, "kind": kind, "side": side, "hero": {"id": hero} if hero else None, "atSecond": None}
            for n, ((kind, side), hero) in enumerate(zip(kinds, heroes))]


class DraftFillsTest(unittest.TestCase):
    def test_a_draft_read_in_full_fills_its_turns(self):
        fills = draft_fills({"startSecond": 100.4, "lockedSecond": 300}, turns("b1", "b2", "p1", "p2"))

        self.assertEqual(fills["draft"]["startSecond"], 100)
        self.assertEqual(len(fills["draft"]["turns"]), 4)

    def test_a_draft_read_in_full_with_a_turn_unread_fills_nothing(self):
        self.assertEqual(draft_fills({"startSecond": 100, "lockedSecond": 300}, turns("b1", None, "p1", "p2")), {})

    def test_a_draft_read_at_its_end_fills_its_span_and_bans_but_no_turn(self):
        d = {"startSecond": 100, "lockedSecond": 300, "turnOrder": "cards"}

        fills = draft_fills(d, turns("b1", None, "p1", "p2"))

        self.assertEqual(fills, {"draft": {"startSecond": 100, "lockedSecond": 300, "turns": []},
                                 "bans": [{"side": "BLUE", "heroes": [{"id": "b1"}]}]})

    def test_a_draft_read_at_its_lock_only_fills_the_lock(self):
        d = {"startSecond": None, "lockedSecond": 300.4, "turnOrder": "cards"}

        fills = draft_fills(d, turns("b1", None, "p1", "p2"))

        self.assertEqual(fills["draft"], {"startSecond": None, "lockedSecond": 300, "turns": []})

    def test_a_draft_without_its_lock_fills_no_span(self):
        d = {"startSecond": 100, "lockedSecond": None, "turnOrder": "cards"}

        self.assertNotIn("draft", draft_fills(d, turns("b1", None, "p1", "p2")))


if __name__ == "__main__":
    unittest.main()
