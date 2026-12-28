import unittest
from dataclasses import replace

from draft import TURNS, Seen, agree, began, drop_out_of_order, match_name, passed, reached, read

BAN_Y, PICK_Y = 740, 860
BAN_SIDE, PICK_SIDE = 80, 160
BAN_X = {"BLUE": [60, 140, 220, 300], "RED": [1860, 1780, 1700, 1620]}
CARD_X = {"BLUE": [80, 250, 420, 590, 760], "RED": [1840, 1670, 1500, 1330, 1160]}
# Lane order of the cards once the draft is locked: the card of the n-th pick goes to place LANE_PLACE[n].
LANE_PLACE = [2, 0, 4, 1, 3]


def box(x, y, side):
    return (x - side / 2, y - side / 2, side, side)


def draft_frames(heroes, hover=None, turn_seconds=10, step=2):
    """Frames of a draft where turn n locks heroes[n] at second 10 n; after the last turn the cards are put in lane
    order. hover = (turn, hero, seconds): that hero shows on the turn's card for those seconds before the right one."""
    places = {}
    count = {(k, s): 0 for k, s in set(TURNS)}
    for n, (kind, side) in enumerate(TURNS):
        places[n] = (kind, side, count[(kind, side)])
        count[(kind, side)] += 1
    end = len(TURNS) * turn_seconds
    frames = []
    for t in range(0, end + 30, step):
        seen = []
        for n, hero in enumerate(heroes):
            kind, side, k = places[n]
            locked = (n + 1) * turn_seconds
            shown = hero
            if hover and hover[0] == n and locked - hover[2] <= t < locked:
                shown = hover[1]
            elif t < locked:
                continue
            if kind == "BAN":
                seen.append(Seen(shown, box(BAN_X[side][k], BAN_Y, BAN_SIDE), True, 0.9))
            else:
                place = LANE_PLACE[k] if t >= end + 10 else k
                seen.append(Seen(shown, box(CARD_X[side][place], PICK_Y, PICK_SIDE), False, 0.9))
        frames.append((float(t), seen))
    return frames


HEROES = [f"hero-{n + 1}" for n in range(len(TURNS))]


def record_of(heroes):
    """The game's record of this draft: each team's bans in the order made, its picks as its line-up."""
    of = {(k, s): [{"id": h} for h, turn in zip(heroes, TURNS) if turn == (k, s)] for k, s in set(TURNS)}
    return {"sides": [{"side": s, "bans": of[("BAN", s)], "participants": [{"hero": h} for h in of[("PICK", s)]]}
                      for s in ("BLUE", "RED")]}


class DraftReadTest(unittest.TestCase):
    def test_every_turn_gets_the_hero_locked_in_it(self):
        d = read(draft_frames(HEROES), 1920)

        self.assertEqual([t["hero"] for t in d.turns], HEROES)

    def test_a_turn_keeps_the_second_its_hero_first_showed(self):
        d = read(draft_frames(HEROES), 1920)

        self.assertEqual(d.turns[4]["atSecond"], 50)

    def test_a_hero_hovered_and_given_up_is_not_picked(self):
        d = read(draft_frames(HEROES, hover=(9, "hovered", 8)), 1920)

        self.assertEqual(d.turns[9]["hero"], "hero-10")
        self.assertNotIn("hovered", [t["hero"] for t in d.turns])

    def test_a_ban_never_read_leaves_its_own_turn_open(self):
        frames = [(t, [s for s in seen if s.hero != "hero-3"]) for t, seen in draft_frames(HEROES)]

        d = read(frames, 1920, record_of(HEROES))

        blue = [t for t in d.turns if (t["kind"], t["side"]) == ("BAN", "BLUE")]
        self.assertEqual([t["hero"] for t in blue], ["hero-1", None, "hero-12", "hero-14"])
        self.assertEqual([t["atSecond"] for t in blue[2:]], [120, 140])

    def test_a_ban_never_read_leaves_its_own_turn_open_where_the_record_lists_the_last_ban_first(self):
        frames = [(t, [s for s in seen if s.hero != "hero-4"]) for t, seen in draft_frames(HEROES)]
        content = record_of(HEROES)
        for side in content["sides"]:
            side["bans"].reverse()

        d = read(frames, 1920, content)

        red = [t for t in d.turns if (t["kind"], t["side"]) == ("BAN", "RED")]
        self.assertEqual([t["hero"] for t in red], ["hero-2", None, "hero-11", "hero-13"])

    def test_a_first_pick_never_read_leaves_the_picks_after_it_on_their_turns(self):
        missed = TURNS.index(("PICK", "RED"))
        frames = [(t, [s for s in seen if s.hero != HEROES[missed]]) for t, seen in draft_frames(HEROES)]
        # The cards are put in lane order after the draft; no hero may show on the outer card then either.
        frames = [(t, seen) for t, seen in frames if t < len(TURNS) * 10 + 10]

        d = read(frames, 1920)

        self.assertEqual([t["hero"] for t in d.turns], [None if n == missed else h for n, h in enumerate(HEROES)])

    def test_a_team_whose_cards_cannot_be_fitted_takes_the_places_of_the_other_team(self):
        first, second = [h for h, turn in zip(HEROES, TURNS) if turn == ("PICK", "BLUE")][:2]
        frames = []
        for t, seen in draft_frames(HEROES):
            # The second pick is not read until late in the draft, and the first one's card slides in from the side.
            seen = [s for s in seen if s.hero != second or t >= 172]
            if t in (52, 54):
                seen = [replace(s, box=box(140, PICK_Y, PICK_SIDE)) if s.hero == first else s for s in seen]
            frames.append((t, seen))

        d = read(frames, 1920)

        self.assertEqual([t["hero"] for t in d.turns], HEROES)

    def test_the_cards_at_the_lock_are_in_lane_order(self):
        d = read(draft_frames(HEROES), 1920)

        blue = [c["hero"] for c in d.cards if c["side"] == "BLUE"]
        picks = [HEROES[n] for n, (kind, side) in enumerate(TURNS) if (kind, side) == ("PICK", "BLUE")]
        self.assertEqual(blue, [picks[LANE_PLACE.index(place)] for place in range(5)])


class DraftEndTest(unittest.TestCase):
    """The draft read on its last frames only, from a little before its last turn to after the lock."""

    def end_of_draft(self):
        frames = draft_frames(HEROES)
        return read([(t, seen) for t, seen in frames if t >= len(TURNS) * 10 - 24], 1920)

    def test_each_team_gets_its_bans_and_picks(self):
        d = self.end_of_draft()

        for kind, side in set(TURNS):
            expected = {HEROES[n] for n, turn in enumerate(TURNS) if turn == (kind, side)}
            self.assertEqual({t["hero"] for t in d.turns if (t["kind"], t["side"]) == (kind, side)}, expected)

    def test_the_cards_at_the_lock_are_in_lane_order(self):
        d = self.end_of_draft()

        red = [c["hero"] for c in sorted((c for c in d.cards if c["side"] == "RED"), key=lambda c: c["place"])]
        picks = [HEROES[n] for n, (kind, side) in enumerate(TURNS) if (kind, side) == ("PICK", "RED")]
        self.assertEqual(red, [picks[LANE_PLACE.index(place)] for place in range(5)])


    def test_camera_frames_after_the_lock_do_not_move_it(self):
        frames = draft_frames(HEROES)
        last = frames[-1][0]
        shapes = [Seen("hero-1", box(x, 735, 70), True, 0.85) for x in (700, 780, 980)]

        d = read(frames + [(last + 2 * n, shapes) for n in range(1, 4)], 1920)

        self.assertEqual(d.lockedSecond, last)

    def test_a_camera_frame_with_more_grey_shapes_than_the_bans_found_does_not_set_the_rows(self):
        # Only three bans are found on the draft; the camera frame shows six grey shapes and no picks.
        frames = [(t, [s for s in seen if not s.grey or s.box[0] < 200])
                  for t, seen in draft_frames(HEROES) if t >= len(TURNS) * 10 - 24]
        shapes = [Seen("hero-1", box(x, 700, 40), True, 0.85) for x in (700, 760, 820, 980, 1040)]
        shapes.append(Seen("hero-2", box(1800, 950, 45), True, 0.85))

        d = read(frames + [(frames[-1][0] + 2, shapes)], 1920)

        picks = {HEROES[n] for n, (kind, _) in enumerate(TURNS) if kind == "PICK"}
        self.assertEqual({t["hero"] for t in d.turns if t["kind"] == "PICK"}, picks)

class BeganTest(unittest.TestCase):
    def test_the_draft_began_at_the_first_frame_with_heroes_before_two_without(self):
        coarse = [(0.0, 0), (20.0, 0), (40.0, 3), (60.0, 0), (80.0, 7), (100.0, 8)]

        self.assertEqual(began(coarse, 80.0), 40.0)

    def test_a_single_hero_found_before_the_draft_is_not_its_start(self):
        coarse = [(0.0, 0), (20.0, 1), (40.0, 0), (60.0, 3), (80.0, 7)]

        self.assertEqual(began(coarse, 80.0), 60.0)


class PassedTest(unittest.TestCase):
    def test_a_look_back_that_has_seen_only_the_draft_goes_on(self):
        self.assertFalse(passed([(100.0, 7), (120.0, 8)], 20))

    def test_a_look_back_past_the_draft_and_two_frames_without_heroes_stops(self):
        coarse = [(0.0, 0), (20.0, 0), (40.0, 0), (60.0, 0), (80.0, 0), (100.0, 7), (120.0, 8)]

        self.assertTrue(passed(coarse, 20))

    def test_heroes_up_to_the_earliest_frame_looked_at_keep_the_look_going(self):
        coarse = [(0.0, 3), (20.0, 3), (40.0, 4), (60.0, 5), (80.0, 2), (100.0, 7), (120.0, 8)]

        self.assertFalse(passed(coarse, 20))

    def test_no_frame_with_six_heroes_keeps_the_look_going(self):
        self.assertFalse(passed([(0.0, 0), (20.0, 2)], 20))


class ReachedTest(unittest.TestCase):
    def test_two_frames_of_the_draft_close_together_are_its_end(self):
        self.assertTrue(reached([100.0, 120.0]))

    def test_one_frame_alone_may_be_heroes_on_another_screen(self):
        self.assertFalse(reached([120.0]))

    def test_frames_far_apart_are_not_one_draft(self):
        self.assertFalse(reached([0.0, 300.0]))

    def test_no_frame_is_no_draft(self):
        self.assertFalse(reached([]))


def texture(seed):
    """A picture of its own for each seed, smooth enough to be found again by template matching."""
    import cv2
    import numpy as np
    noise = np.random.default_rng(seed).integers(0, 256, (55, 55, 3), dtype=np.uint8)
    return cv2.GaussianBlur(noise, (7, 7), 0)


CAM_BAN_X = {"BLUE": [310, 390, 470, 550], "RED": [1610, 1530, 1450, 1370]}


def cam_frames(turn_seconds=10, step=2, ban_y=735):
    """Frames of a draft over the player cameras: player photos on the cards until each pick, picks filling the cards
    from the outer edge, then the cards put in lane order (lane LANE_PLACE[k] for the k-th pick of a team)."""
    places = {}
    count = {(k, s): 0 for k, s in set(TURNS)}
    for n, (kind, side) in enumerate(TURNS):
        places[n] = (kind, side, count[(kind, side)])
        count[(kind, side)] += 1
    art = {h: texture(100 + n) for n, h in enumerate(HEROES)}
    photos = [texture(200 + n) for n in range(10)]
    end = len(TURNS) * turn_seconds
    frames = []
    for t in range(0, end + 40, step):
        seen = []
        cards = {(side, p): photos[i * 5 + p] for i, side in enumerate(("BLUE", "RED")) for p in range(5)}
        for n, hero in enumerate(HEROES):
            kind, side, k = places[n]
            if t < (n + 1) * turn_seconds:
                continue
            if kind == "BAN":
                seen.append(Seen(hero, box(CAM_BAN_X[side][k], ban_y, 65), True, 0.9))
            else:
                cards[(side, LANE_PLACE[k] if t >= end + 10 else k)] = art[hero]
        frames.append((float(t), seen, [cards[(side, p)] for side in ("BLUE", "RED") for p in range(5)]))
    return frames


def cam_record():
    sides = []
    for side in ("BLUE", "RED"):
        picks = [HEROES[n] for n, (kind, s) in enumerate(TURNS) if (kind, s) == ("PICK", side)]
        lanes = ["TOP", "JUNGLE", "MID", "DRAGON", "SUPPORT"]
        sides.append({"side": side, "participants": [{"hero": {"id": h}, "lane": lanes[LANE_PLACE[k]]}
                                                     for k, h in enumerate(picks)]})
    return {"sides": sides}


class CamPicksTest(unittest.TestCase):
    def test_picks_shown_as_card_art_get_their_turns(self):
        from draft import cam_picks
        frames = cam_frames()

        found, _ = cam_picks(frames, cam_record())
        d = read([(t, s + found.get(t, [])) for t, s, _ in frames], 1920)

        self.assertEqual([t["hero"] for t in d.turns], HEROES)

    def test_a_strip_of_cards_along_the_bottom_is_read_with_its_own_layout(self):
        from draft import CAM_LAYOUTS, cam_picks, with_cam_picks
        strip = next(layout for layout in CAM_LAYOUTS if layout.name == "S26")
        frames = cam_frames(ban_y=783)

        found, _ = cam_picks(frames, cam_record(), strip)
        d = read(with_cam_picks(frames, found, strip), 1920)

        self.assertEqual([t["hero"] for t in d.turns], HEROES)

    def test_a_ban_row_lower_than_the_layout_shows_no_draft(self):
        from draft import cam_picks
        frames = cam_frames(ban_y=783)

        found, notes = cam_picks(frames, cam_record())

        self.assertEqual(found, {})

    def test_cards_filled_before_the_bans_are_not_read(self):
        from draft import cam_picks
        frames = cam_frames()
        last = frames[-1][2]
        frames = [(t, s, last) for t, s, _ in frames]

        found, notes = cam_picks(frames, cam_record())

        self.assertEqual(found, {})


    def test_the_end_of_the_draft_after_a_frame_of_its_start_is_read(self):
        from draft import cam_picks
        end = len(TURNS) * 10
        frames = [f for f in cam_frames() if f[0] in (40.0, 60.0) or f[0] >= end - 24]

        found, _ = cam_picks(frames, cam_record(), from_start=False)
        d = read([(t, s + found.get(t, [])) for t, s, _ in frames], 1920)

        blue = {HEROES[n] for n, turn in enumerate(TURNS) if turn == ("PICK", "BLUE")}
        self.assertEqual({t["hero"] for t in d.turns if (t["kind"], t["side"]) == ("PICK", "BLUE")}, blue)

    def test_cards_that_never_change_are_not_read_from_the_end_of_the_draft(self):
        from draft import cam_picks
        frames = cam_frames()
        last = frames[-1][2]
        frames = [(t, s, last) for t, s, _ in frames if t in (40.0, 60.0) or t >= len(TURNS) * 10 - 24]

        found, notes = cam_picks(frames, cam_record(), from_start=False)

        self.assertEqual(found, {})


class DropOutOfOrderTest(unittest.TestCase):
    def test_a_second_earlier_than_the_turns_before_it_is_cleared(self):
        turns = [{"atSecond": s} for s in (100, 110, 60, 120, 130)]

        self.assertEqual(drop_out_of_order(turns), 1)
        self.assertEqual([t["atSecond"] for t in turns], [100, 110, None, 120, 130])

    def test_two_picks_of_one_turn_a_frame_apart_either_way_both_stay(self):
        turns = [{"atSecond": s} for s in (100, 112, 110, 130)]

        self.assertEqual(drop_out_of_order(turns), 0)


RECORD = {"sides": [{"side": "BLUE", "bans": [{"id": "b1"}, {"id": "b2"}],
                     "participants": [{"hero": {"id": "p1"}}, {"hero": {"id": "p2"}}]},
                    {"side": "RED", "bans": [{"id": "b3"}], "participants": [{"hero": {"id": "p3"}}]}]}


class AgreeTest(unittest.TestCase):
    def test_a_hero_the_record_does_not_have_for_that_team_is_left_empty(self):
        turns = [{"order": 1, "kind": "PICK", "side": "RED", "hero": "p1", "atSecond": 50},
                 {"order": 2, "kind": "PICK", "side": "RED", "hero": "p3", "atSecond": 60}]

        agree(turns, RECORD)

        self.assertEqual([t["hero"] for t in turns], [None, "p3"])

    def test_the_one_hero_left_fills_the_one_empty_turn_without_a_second(self):
        turns = [{"order": 1, "kind": "BAN", "side": "BLUE", "hero": "b1", "atSecond": 10},
                 {"order": 3, "kind": "BAN", "side": "BLUE", "hero": None, "atSecond": None}]

        agree(turns, RECORD)

        self.assertEqual((turns[1]["hero"], turns[1]["atSecond"]), ("b2", None))

    def test_a_ban_left_over_does_not_fill_a_turn_the_record_gives_to_another(self):
        turns = [{"order": o, "kind": "BAN", "side": "BLUE", "hero": h, "atSecond": None}
                 for o, h in ((1, "hero-1"), (3, "hero-14"), (12, "hero-12"), (14, None))]

        agree(turns, record_of(HEROES))

        self.assertEqual([t["hero"] for t in turns], ["hero-1", "hero-14", "hero-12", None])

    def test_a_ban_left_over_fills_its_turn_where_the_record_lists_the_last_ban_first(self):
        turns = [{"order": o, "kind": "BAN", "side": "RED", "hero": h, "atSecond": None}
                 for o, h in ((2, "hero-2"), (4, None), (11, "hero-11"), (13, "hero-13"))]
        content = record_of(HEROES)
        for side in content["sides"]:
            side["bans"].reverse()

        agree(turns, content)

        self.assertEqual([t["hero"] for t in turns], ["hero-2", "hero-4", "hero-11", "hero-13"])

    def test_a_ban_read_for_a_team_whose_record_keeps_no_ban_stays(self):
        record = {"sides": [{"side": "BLUE", "bans": [], "participants": [{"hero": {"id": "p1"}}]}]}
        turns = [{"order": 1, "kind": "BAN", "side": "BLUE", "hero": "x9", "atSecond": 10}]

        agree(turns, record)

        self.assertEqual(turns[0]["hero"], "x9")


class MatchNameTest(unittest.TestCase):
    PEOPLE = [{"id": "p1", "name": "Lai Bâng", "names": []}, {"id": "p2", "name": "Yiwei", "names": ["YW"]}]

    def test_a_name_read_with_a_missing_accent_finds_its_player(self):
        player, _ = match_name("LAI BANG", self.PEOPLE)

        self.assertEqual(player["id"], "p1")

    def test_a_name_like_nobody_finds_no_one(self):
        player, _ = match_name("Zephys", self.PEOPLE)

        self.assertIsNone(player)


if __name__ == "__main__":
    unittest.main()
