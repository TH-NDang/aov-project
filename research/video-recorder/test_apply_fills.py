import unittest

from apply_fills import fit_build, fit_draft, fit_fights, merged


def game(**content):
    base = {"sides": [{"side": "BLUE", "participants": [{"hero": {"id": "h1"}}, {"hero": {"id": "h2"},
                                                                               "playerId": "p2"}]},
                      {"side": "RED", "participants": [{"hero": {"id": "h3"}}]}]}
    base.update(content)
    return base


FIGHT = {"id": "auto-1", "fromSeconds": 300, "toSeconds": 320}


def draft(*seconds, start=100, locked=200):
    picks = [("BLUE", "h1"), ("RED", "h3"), ("BLUE", "h2")]
    return {"startSecond": start, "lockedSecond": locked,
            "turns": [{"order": i + 1, "kind": "PICK", "side": side, "hero": {"id": hero}, "atSecond": at}
                      for i, ((side, hero), at) in enumerate(zip(picks, seconds))]}


class MergedTest(unittest.TestCase):
    def test_empty_fields_are_filled(self):
        fills = {"start": {"sourceTimestampSeconds": 1200, "pauses": [{"atSeconds": 400, "durationSeconds": 60}]},
                 "fights": [FIGHT], "draft": draft(110, 120, 130),
                 "players": [{"side": "BLUE", "heroId": "h1", "playerId": "p1"}],
                 "builds": [{"side": "RED", "heroId": "h3", "steps": [{"item": {"id": "i"}}]}]}

        content, done = merged(game(), fills)

        self.assertEqual(done, ["start", "pauses", "fights", "draft", "player", "build"])
        self.assertEqual(content["sourceTimestampSeconds"], 1200)
        self.assertEqual(content["sides"][0]["participants"][0]["playerId"], "p1")

    def test_what_the_game_already_has_is_left_as_it_is(self):
        fills = {"start": {"sourceTimestampSeconds": 1200, "pauses": []}, "fights": [FIGHT],
                 "draft": {"turns": [{"order": 1}]}, "players": [{"side": "BLUE", "heroId": "h2", "playerId": "p9"}]}
        recorded = game(sourceTimestampSeconds=900, timeline={"fights": [{"id": "mine"}]},
                        draft={"turns": [{"order": 1, "hero": {"id": "x"}}]})

        content, done = merged(recorded, fills)

        self.assertEqual(done, [])
        self.assertEqual(content, recorded)

    def test_objectives_fill_a_timeline_without_events(self):
        taken = [{"id": f"auto-{k}", "atSeconds": at} for k, at in enumerate((130, 1220), 1)]
        fights = {"fights": [{"id": "mine"}], "pauses": [], "events": []}

        content, done = merged(game(durationSeconds=1200, timeline=fights), {"objectives": taken})
        again, twice = merged(content, {"objectives": taken})

        self.assertEqual((done, content["timeline"]["events"]), (["objectives"], taken[:1]))
        self.assertEqual((twice, again), ([], content))

    def test_an_old_reading_that_ends_at_fifteen_minutes_takes_what_came_later(self):
        read = [{"id": f"auto-{k}", "atSeconds": at} for k, at in enumerate((130, 890, 930), 1)]

        def events(*recorded):
            timeline = {"events": [{"id": i, "atSeconds": at} for i, at in recorded]}
            return [e["id"] for e in merged(game(timeline=timeline), {"objectives": read})[0]["timeline"]["events"]]

        self.assertEqual(events(("v1", 131)), ["v1", "auto-3"])
        self.assertEqual(events(("v1", 131), ("v2", 1100)), ["v1", "v2"])
        self.assertEqual(events(("mine", 131)), ["mine"])

    def test_what_was_taken_right_before_fifteen_minutes_is_not_added_twice(self):
        def tower(event_id, at, side="RED"):
            return {"id": event_id, "atSeconds": at, "side": side, "objective": "TURRET"}

        read = [tower("auto-o1", 904), tower("auto-o2", 906, "BLUE"), tower("auto-o3", 912)]
        content, _ = merged(game(timeline={"events": [tower("v1", 898)]}), {"objectives": read})

        self.assertEqual([e["id"] for e in content["timeline"]["events"]], ["v1", "auto-o2", "auto-o3"])

    def test_a_better_reading_takes_the_place_of_an_untouched_one_only(self):
        was = [{"id": "auto-1", "fromSeconds": 600, "toSeconds": 620, "favoured": None, "blueKills": 2}]
        now = [{**was[0], "toSeconds": 700, "favoured": "BLUE", "blueKills": 4}]
        fills = {"fights": now, "again": {"fights": {"told": [[{**was[0], "blueKills": 3}], was], "now": now}}}

        def after(*recorded):
            content, done = merged(game(durationSeconds=650, timeline={"fights": list(recorded)}), fills)
            return content["timeline"]["fights"], done

        self.assertEqual(after({**was[0], "note": None, "tags": []}), ([{**now[0], "toSeconds": 650}], ["fightsAgain"]))
        changed = {**was[0], "note": "the owner's own words"}
        self.assertEqual(after(changed), ([changed], []))
        self.assertEqual(after()[1], ["fights"])

    def test_a_player_already_seated_elsewhere_is_not_seated_twice(self):
        content, done = merged(game(), {"players": [{"side": "BLUE", "heroId": "h1", "playerId": "p2"}]})

        self.assertEqual(done, [])
        self.assertNotIn("playerId", content["sides"][0]["participants"][0])

    def test_a_player_finds_a_seat_the_record_names_by_its_hero_name_alone(self):
        recorded = game()
        recorded["sides"][1]["participants"].append({"hero": {"id": None, "name": "The Joker"}})
        joker = {"id": None, "name": "The Joker"}

        content, done = merged(recorded, {"players": [{"side": "RED", "heroId": "s", "hero": joker,
                                                       "playerId": "p7"}]})

        self.assertEqual(done, ["player"])
        self.assertEqual(content["sides"][1]["participants"][1]["playerId"], "p7")

    def test_a_spell_and_a_main_emblem_fill_a_seat_without_them(self):
        fills = {"spells": [{"side": "BLUE", "heroId": "h1", "spell": {"id": "s", "name": "Flicker"}}],
                 "enchantments": [{"side": "BLUE", "heroId": "h1", "enchantment": {"id": "e", "name": "Ember"},
                                   "branchCode": "fire"}]}

        content, done = merged(game(), fills)

        seat = content["sides"][0]["participants"][0]
        self.assertEqual(done, ["spell", "enchantment"])
        self.assertEqual(seat["spell"], {"id": "s", "name": "Flicker"})
        self.assertEqual(seat["enchantments"]["status"], "PARTIAL")
        self.assertEqual(seat["enchantments"]["entries"], [{"tier": 3, "primary": True,
                                                            "selection": {"id": "e", "name": "Ember"},
                                                            "branchCode": "fire"}])

    def test_a_whole_loadout_fills_a_seat_as_seen_in_full(self):
        fills = {"enchantments": [{"side": "BLUE", "heroId": "h1", "entries": [{"tier": 1}], "complete": True}],
                 "arcana": [{"side": "BLUE", "heroId": "h1", "entries": [{"count": 10}], "complete": False}]}

        content, done = merged(game(), fills)

        seat = content["sides"][0]["participants"][0]
        self.assertEqual(done, ["enchantment", "arcana"])
        self.assertEqual((seat["enchantments"]["status"], seat["enchantments"]["note"]), ("KNOWN", None))
        self.assertEqual((seat["arcana"]["status"], seat["arcana"]["entries"]), ("PARTIAL", [{"count": 10}]))

    def test_a_recorded_spell_and_recorded_emblems_stay(self):
        recorded = game()
        seat = recorded["sides"][0]["participants"][0]
        seat["spell"] = {"id": "mine"}
        seat["enchantments"] = {"status": "COMPLETE", "entries": [{"tier": 3, "selection": {"id": "x"}}]}
        fills = {"spells": [{"side": "BLUE", "heroId": "h1", "spell": {"id": "s"}}],
                 "enchantments": [{"side": "BLUE", "heroId": "h1", "enchantment": {"id": "e"}, "branchCode": "b"}]}

        content, done = merged(recorded, fills)

        self.assertEqual(done, [])
        self.assertEqual(content, recorded)

    def test_a_side_without_bans_takes_the_bans_of_the_filled_draft(self):
        d = draft(110, 120, 130)
        d["turns"] = [{"order": 1, "kind": "BAN", "side": "RED", "hero": {"id": "b1", "name": "Keera"},
                       "atSecond": 105}] + [dict(t, order=t["order"] + 1) for t in d["turns"]]

        content, done = merged(game(), {"draft": d})

        self.assertEqual(done, ["draft", "bans"])
        self.assertEqual(content["sides"][1]["bans"], [{"id": "b1", "name": "Keera"}])
        self.assertNotIn("bans", content["sides"][0])

    def test_end_of_game_stats_fill_a_side_and_the_seat_of_the_player_named(self):
        fills = {"sideStats": [{"side": "BLUE", "stats": {"kills": 8, "gold": 47942, "bosses": None}}],
                 "playerStats": [{"side": "BLUE", "playerId": "p2", "stats": {"kills": 2, "damageDealt": None}},
                                 {"side": "RED", "playerId": "p2", "stats": {"kills": 5}}]}

        content, done = merged(game(), fills)

        self.assertEqual(done, ["sideStats", "playerStats"])
        self.assertEqual(content["sides"][0]["stats"], {"kills": 8, "gold": 47942})
        self.assertEqual(content["sides"][0]["participants"][1]["stats"], {"kills": 2})
        self.assertNotIn("stats", content["sides"][1]["participants"][0])

    def test_stats_already_recorded_stay(self):
        recorded = game()
        recorded["sides"][0]["stats"] = {"kills": 9}
        recorded["sides"][0]["participants"][1]["stats"] = {"deaths": 1}
        fills = {"sideStats": [{"side": "BLUE", "stats": {"kills": 8}}],
                 "playerStats": [{"side": "BLUE", "playerId": "p2", "stats": {"kills": 2}}]}

        content, done = merged(recorded, fills)

        self.assertEqual(done, [])
        self.assertEqual(content["sides"][0]["stats"], {"kills": 9})
        self.assertEqual(content["sides"][0]["participants"][1]["stats"], {"deaths": 1})


def step(item, at, replaces=None, parts=None):
    return {"item": {"id": item}, "atSeconds": at, "replaces": [{"id": r} for r in replaces or []],
            "from": [{"id": p} for p in parts or []]}


class FitBuildTest(unittest.TestCase):
    def test_an_item_bought_again_keeps_only_its_first_step(self):
        steps = [step("boots", 100), step("sword", 200, replaces=["boots"]), step("boots", 300)]

        fitted = fit_build(steps, 1200)

        self.assertEqual([s["item"]["id"] for s in fitted], ["boots", "sword"])

    def test_a_replaced_item_no_longer_held_is_dropped_from_the_step(self):
        steps = [step("a", 100), step("b", 200, replaces=["a"]), step("a", 300), step("c", 400, replaces=["a"])]

        fitted = fit_build(steps, 1200)

        self.assertEqual(fitted[2]["replaces"], [])

    def test_what_an_item_bought_again_replaced_is_replaced_by_the_next_step(self):
        steps = [step(f"i{n}", 100 * n) for n in range(6)]
        steps += [step("i0", 700, replaces=["i1"]), step("late", 700)]

        fitted = fit_build(steps, 1200)

        self.assertEqual([p["id"] for p in fitted[-1]["replaces"]], ["i1"])

    def test_a_step_replaces_two_items_and_leaves_the_others_to_the_next(self):
        steps = [step(f"i{n}", 100 * n) for n in range(4)]
        steps += [step("big", 700, replaces=["i0", "i1", "i2"]), step("late", 800)]

        fitted = fit_build(steps, 1200)

        self.assertEqual([[p["id"] for p in s["replaces"]] for s in fitted[-2:]], [["i0", "i1"], ["i2"]])

    def test_a_step_after_the_end_of_the_game_is_left_out(self):
        self.assertEqual(len(fit_build([step("a", 100), step("b", 1300)], 1200)), 1)

    def test_more_than_six_items_held_at_the_end_fit_nothing(self):
        self.assertIsNone(fit_build([step(f"i{n}", 100 * n) for n in range(7)], 1200))


class FitFightsTest(unittest.TestCase):
    def test_a_fight_running_past_the_end_of_the_game_ends_with_it(self):
        fights = fit_fights([{"id": "a", "fromSeconds": 1180, "toSeconds": 1215}], 1200)

        self.assertEqual(fights[0]["toSeconds"], 1200)

    def test_a_fight_starting_at_the_end_of_the_game_is_left_out(self):
        self.assertEqual(fit_fights([{"id": "a", "fromSeconds": 1200, "toSeconds": 1215}], 1200), [])


if __name__ == "__main__":
    unittest.main()


class FitDraftTest(unittest.TestCase):
    def test_a_second_earlier_than_the_turn_before_is_cleared(self):
        fitted = fit_draft(draft(110, 140, 137), 1200, game()["sides"])

        self.assertEqual([t["atSecond"] for t in fitted["turns"]], [110, 140, None])

    def test_a_lock_without_a_start_stays_and_clears_the_seconds(self):
        fitted = fit_draft(draft(110, 120, 130, start=None, locked=400), 1200, game()["sides"])

        self.assertEqual((fitted["startSecond"], fitted["lockedSecond"]), (None, 400))
        self.assertEqual([t["atSecond"] for t in fitted["turns"]], [None, None, None])

    def test_marks_after_the_game_start_clear_the_seconds(self):
        fitted = fit_draft(draft(110, 120, 130, start=1300, locked=1400), 1200, game()["sides"])

        self.assertEqual((fitted["startSecond"], fitted["lockedSecond"]), (None, None))
        self.assertEqual([t["atSecond"] for t in fitted["turns"]], [None, None, None])

    def test_a_draft_without_a_hero_of_the_line_up_is_not_filled(self):
        sides = game()["sides"]
        sides[1]["participants"].append({"hero": {"id": "h9"}})

        self.assertIsNone(fit_draft(draft(110, 120, 130), 1200, sides))

    def test_a_pick_without_a_hero_is_not_filled(self):
        d = draft(110, 120, 130)
        d["turns"][1]["hero"] = None

        self.assertIsNone(fit_draft(d, 1200, game()["sides"]))


SPAN = {"startSecond": 100, "lockedSecond": 300, "turns": []}


class DraftReadAtItsEndTest(unittest.TestCase):
    def test_its_span_fills_a_draft_without_marks(self):
        content, done = merged(game(sourceTimestampSeconds=1200), {"draft": SPAN})

        self.assertEqual(done, ["draftSpan"])
        self.assertEqual(content["draft"], SPAN)

    def test_its_span_leaves_marks_already_recorded(self):
        recorded = game(draft={"startSecond": 50, "lockedSecond": 90, "turns": []})

        content, done = merged(recorded, {"draft": SPAN})

        self.assertEqual(done, [])
        self.assertEqual(content, recorded)

    def test_a_span_locked_after_the_game_starts_is_not_filled(self):
        content, done = merged(game(sourceTimestampSeconds=250), {"draft": SPAN})

        self.assertEqual(done, [])

    def test_a_lock_without_its_start_fills_a_draft_without_marks(self):
        lock = {"startSecond": None, "lockedSecond": 300, "turns": []}

        content, done = merged(game(sourceTimestampSeconds=1200), {"draft": lock})

        self.assertEqual(done, ["draftSpan"])
        self.assertEqual(content["draft"], lock)

    def test_its_bans_fill_a_side_without_bans_but_no_hero_of_the_game(self):
        bans = [{"side": "RED", "heroes": [{"id": "h1"}, {"id": "b1"}, {"id": "b2"}]}]

        content, done = merged(game(), {"bans": bans})

        self.assertEqual(done, ["readBans"])
        self.assertEqual(content["sides"][1]["bans"], [{"id": "b1"}, {"id": "b2"}])

    def test_its_bans_leave_a_side_with_bans(self):
        recorded = game()
        recorded["sides"][1]["bans"] = [{"id": "b9"}]

        content, done = merged(recorded, {"bans": [{"side": "RED", "heroes": [{"id": "b1"}]}]})

        self.assertEqual(done, [])
        self.assertEqual(content["sides"][1]["bans"], [{"id": "b9"}])
