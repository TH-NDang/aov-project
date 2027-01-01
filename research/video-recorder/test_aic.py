import os
import unittest
from unittest import mock

import cv2
import numpy as np

import aic
import kept_pictures
from draft import TURNS

BLUE, RED = (255, 90, 60), (40, 30, 230)
COLOUR = {"BLUE": BLUE, "RED": RED}


def blank():
    return np.zeros((1080, 1920, 3), np.uint8)


def strip_frame():
    frame = blank()
    for side in aic.SIDES:
        for left in aic.CARD_LEFT[side]:
            frame[aic.CARD_TOP:aic.CARD_TOP + aic.CARD_HEIGHT, left:left + 3] = COLOUR[side]
    return frame


def panels_frame(line=False):
    frame = blank()
    for side in aic.SIDES:
        top = aic.PANEL_TOP[side]
        for x in aic.PANEL_LEFT:
            frame[top + 336:top + 340, x + 8:x + 328] = COLOUR[side]
            if line:
                frame[top + 182:top + 184, x + 8:x + 328] = (163, 64, 46) if side == "BLUE" else (46, 40, 163)
    return frame


def picture(seed, width, height):
    small = np.random.default_rng(seed).integers(0, 255, (height // 8 + 1, width // 8 + 1, 3), np.uint8)
    return cv2.resize(small, (width, height), interpolation=cv2.INTER_CUBIC)


class ScreensTest(unittest.TestCase):
    def test_ten_cards_edged_in_the_team_colours_are_the_draft(self):
        self.assertTrue(aic.is_draft(strip_frame()))

    def test_a_frame_of_play_is_not_the_draft(self):
        self.assertFalse(aic.is_draft(picture(1, 1920, 1080)))

    def test_ten_panels_are_a_loadout_screen(self):
        self.assertTrue(aic.is_loadout(panels_frame()))
        self.assertFalse(aic.is_loadout(strip_frame()))

    def test_a_line_under_the_cameras_tells_the_emblem_screen(self):
        self.assertTrue(aic.shows_emblems(panels_frame(line=True)))
        self.assertFalse(aic.shows_emblems(panels_frame()))


class PickedTest(unittest.TestCase):
    MINE = ["a", "b", "c", "d", "e"]

    def test_picks_are_in_the_order_of_the_first_full_frame(self):
        shown = [["a", None, None, None, None], ["a", "b", "c", "d", None], list("abcde"), list("abcde"),
                 list("ecabd")]

        self.assertEqual(aic.picked(shown, self.MINE), (list("abcde"), 2))

    def test_a_full_frame_unlike_the_next_is_passed_over(self):
        shown = [list("abcde"), list("abced"), list("abced")]

        self.assertEqual(aic.picked(shown, self.MINE)[0], list("abced"))

    def test_a_hero_of_the_other_team_is_no_pick(self):
        self.assertEqual(aic.picked([["a", "x", None, None, None]] * 2, self.MINE)[0], ["a", None, None, None, None])

    def test_no_card_read_gives_no_pick(self):
        self.assertEqual(aic.picked([[None] * 5], self.MINE), ([None] * 5, 0))


class Drawn:
    """Portraits drawn at random, one a hero."""

    def __init__(self, heroes):
        self.urls = {h: h for h in heroes}
        self.pictures = {h: picture(n + 10, 130, 204) for n, h in enumerate(heroes)}

    def card(self, hero):
        return [self.pictures[hero]]

    def ban(self, hero):
        return [cv2.cvtColor(self.pictures[hero], cv2.COLOR_BGR2GRAY)]


class ReadDraftTest(unittest.TestCase):
    def setUp(self):
        self.heroes = [f"h{n}" for n in range(1, 19)]
        self.portraits = Drawn(self.heroes + ["other"])
        self.turn = dict(zip(self.heroes, TURNS))

    def content(self):
        def mine(kind, side):
            return [{"id": h} for h, t in self.turn.items() if t == (kind, side)]

        return {"sides": [{"side": s, "participants": [{"hero": h} for h in mine("PICK", s)],
                           "bans": mine("BAN", s)} for s in aic.SIDES]}

    def frame_after(self, turns):
        frame = strip_frame()
        nth = {}
        ax, ay, aw, ah = aic.ART
        for hero in self.heroes[:turns]:
            kind, side = self.turn[hero]
            k = nth[(kind, side)] = nth.get((kind, side), -1) + 1
            art = self.portraits.pictures[hero]
            if kind == "PICK":
                left = aic.CARD_LEFT[side][k] + ax
                frame[aic.CARD_TOP + ay:aic.CARD_TOP + ay + ah, left:left + aw] = cv2.resize(
                    art[20:20 + ah // 2, 10:10 + aw // 2], (aw, ah))
            else:
                left = aic.BAN_LEFT[side][k]
                frame[aic.BAN_TOP:aic.BAN_TOP + 70, left:left + 70] = cv2.cvtColor(
                    cv2.cvtColor(art[20:90, 20:90], cv2.COLOR_BGR2GRAY), cv2.COLOR_GRAY2BGR)
        return frame

    def test_the_turns_get_their_heroes_and_seconds(self):
        strips = [aic.strip_of(1000 + 10 * n, self.frame_after(n)) for n in range(19)]
        strips.append(aic.strip_of(1190, self.frame_after(18)))

        d = aic.read_draft(strips, self.content(), self.portraits)

        self.assertEqual([t["hero"] for t in d.turns], self.heroes)
        self.assertEqual([t["atSecond"] for t in d.turns], [1010 + 10 * n for n in range(18)])
        self.assertEqual((d.startSecond, d.lockedSecond), (1000, 1190))

    def test_cards_of_another_game_show_its_heroes(self):
        strips = [aic.strip_of(1000, self.frame_after(18))]
        swapped = {h: ("BAN" if k == "PICK" else "PICK", s) for h, (k, s) in self.turn.items()}
        record = self.content()
        with mock.patch.object(self, "turn", swapped):
            record = self.content()

        d = aic.read_draft(strips, record, self.portraits)

        picked = {h for h, (kind, _) in self.turn.items() if kind == "PICK"}
        self.assertEqual({c["hero"] for c in d.cards}, picked)


class LaneTest(unittest.TestCase):
    LANES = ["top", "jungle", "mid", "dragon", "support"]

    def test_heads_standing_as_recorded_fill_the_other_lanes(self):
        self.assertEqual(aic._by_lane(["top", None, "mid", None, None], self.LANES), self.LANES)

    def test_heads_in_other_places_leave_the_rest_unknown(self):
        self.assertEqual(aic._by_lane(["mid", None, "top", None, None], self.LANES), ["mid", None, "top", None, None])

    def test_one_place_left_takes_the_hero_left(self):
        self.assertEqual(aic._by_lane(["mid", "jungle", "top", "dragon", None], self.LANES),
                         ["mid", "jungle", "top", "dragon", "support"])


class EmblemSetTest(unittest.TestCase):
    def setUp(self):
        self.kit = aic.EmblemKit([])
        for i, branch, tier in (("f1", "fire", 1), ("f2", "fire", 2), ("f3", "fire", 3), ("w1", "water", 1),
                                ("w2", "water", 2), ("w3", "water", 3), ("e1", "earth", 1), ("e2", "earth", 2)):
            self.kit.by_id[i] = {"branch": branch, "tier": tier}

    def places(self, *ids):
        return dict(zip(("main", "one", "two", "left", "right"), ids))

    def test_three_of_a_branch_and_two_of_another_are_a_set(self):
        entries = self.kit.set_of(self.places("f3", "f1", "f2", "w1", "w2"))

        self.assertEqual([(e["id"], e["primary"]) for e in entries],
                         [("f3", True), ("f1", True), ("f2", True), ("w1", False), ("w2", False)])

    def test_two_branches_at_the_bottom_must_both_be_tier_1(self):
        self.assertEqual(len(self.kit.set_of(self.places("f3", "f1", "f2", "w1", "e1"))), 5)
        self.assertIsNone(self.kit.set_of(self.places("f3", "f1", "f2", "w1", "e2")))

    def test_main_emblems_of_two_branches_are_no_set(self):
        self.assertIsNone(self.kit.set_of(self.places("w3", "f1", "f2", "w1", "w2")))


class ArcanaTest(unittest.TestCase):
    def test_a_misread_stat_is_still_told(self):
        self.assertEqual([k for k, _ in aic.labels_in("Attack Danage")], ["physical-attack"])

    def test_a_longer_stat_name_is_not_taken_for_a_shorter_one(self):
        self.assertEqual([k for k, _ in aic.labels_in("Magic Life Steal")], ["magic-lifesteal"])
        self.assertEqual([k for k, _ in aic.labels_in("Armor Pience")], ["armor-penetration"])
        self.assertEqual([k for k, _ in aic.labels_in("Critical Chance Armor")], ["critical-chance", "armor"])

    def test_two_names_read_without_a_space_between_are_told_apart(self):
        self.assertEqual([k for k, _ in aic.labels_in("Movement SpeedMovement Speed")], ["movement-speed"] * 2)

    def test_numbers_are_no_stat(self):
        self.assertEqual(aic.labels_in("+3.2 6.4%"), [])

    def test_two_kinds_read_as_one_line_stand_in_their_own_places(self):
        lines = [("Attack Damage Attack Speed", 16, 101, 190, 10), ("Armor Pierce", 16, 119, 60, 10),
                 ("Magic Pierce", 121, 119, 60, 10), ("Max HP", 16, 206, 40, 10), ("VIT", 20, 8, 40, 14)]

        kinds = aic.arcana_lines(lines)

        self.assertEqual(kinds["RED"], {0: {"physical-attack", "armor-penetration"},
                                        1: {"attack-speed", "magic-penetration"}})
        self.assertEqual(kinds["GREEN"], {0: {"max-health"}})
        self.assertEqual(kinds["PURPLE"], {})

    def test_one_line_off_the_middle_of_its_row_had_another(self):
        self.assertIn(aic.MISSED, aic.arcana_lines([("Attack Damage", 16, 101, 90, 10)])["RED"][0])

    def test_the_only_kind_of_a_colour_has_all_ten(self):
        self.assertEqual(aic.counts_of([{}]), (10,))

    def test_counts_add_up_to_ten(self):
        def scores(**best):
            return {n: best.get(f"n{n}", 0.3) for n in range(1, 10)}

        self.assertEqual(aic.counts_of([scores(n9=0.8, n8=0.85), scores(n1=0.9)]), (9, 1))
        self.assertEqual(aic.counts_of([scores(n2=0.9), scores(n4=0.9), scores(n4=0.9)]), (2, 4, 4))

    def test_counts_that_fit_alike_are_left_out(self):
        self.assertIsNone(aic.counts_of([{n: 0.5 for n in range(1, 10)}] * 2))

    @unittest.skipUnless(os.path.exists(aic.DIGITS), kept_pictures.PULL)
    def test_each_kept_digit_fits_itself_best(self):
        digits = cv2.imread(aic.DIGITS, cv2.IMREAD_GRAYSCALE)
        for n in range(9):
            badge = np.zeros((112, 128), np.float32)
            badge[34:70, 58:94] = digits[:, 36 * n:36 * (n + 1)]
            scores = aic.digit_scores(badge)

            self.assertEqual(max(scores, key=scores.get), n + 1)


def reading(players, icons=0):
    return {"players": [{"playerId": str(k)} for k in range(players)], "spells": [{}] * icons, "emblems": []}


class BestBoardTest(unittest.TestCase):
    def test_a_board_naming_few_players_is_another_board(self):
        self.assertIsNone(aic.best_board([reading(1, 10), None], rosters=True))

    def test_the_board_naming_more_players_is_the_one_on_screen(self):
        many = reading(10)
        self.assertIs(aic.best_board([reading(4, 10), many], rosters=True), many)

    def test_without_rosters_a_board_is_judged_by_its_icons(self):
        icons = reading(0, 8)
        self.assertIs(aic.best_board([icons, reading(0, 2)], rosters=False), icons)


def painted(bgr):
    picture = np.zeros((16, 16, 3), np.uint8)
    picture[4:12, 4:12] = bgr
    return picture


class HueTest(unittest.TestCase):
    def test_a_dark_picture_has_no_hue(self):
        self.assertIsNone(aic._hue(np.full((16, 16, 3), 30, np.uint8)))

    def test_a_green_emblem_is_not_matched_with_a_yellow_one(self):
        self.assertFalse(aic._same_hue(aic._hue(painted((40, 200, 60))), aic._hue(painted((30, 200, 230)))))

    def test_red_hues_on_both_ends_of_the_circle_are_one_colour(self):
        self.assertTrue(aic._same_hue(aic._hue(painted((60, 30, 230))), aic._hue(painted((30, 60, 230)))))

    def test_the_mask_keeps_the_colour_outside_it_out(self):
        picture = painted((40, 200, 60))
        picture[0:4] = (30, 200, 230)
        mask = np.zeros((16, 16), np.uint8)
        mask[4:12, 4:12] = 255
        self.assertTrue(aic._same_hue(aic._hue(picture, mask), aic._hue(painted((40, 200, 60)))))


if __name__ == "__main__":
    unittest.main()
