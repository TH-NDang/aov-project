import os
import unittest
from collections import Counter
from unittest import mock

import cv2
import numpy as np

import kept_pictures
import observer_panel
from observer_panel import Row, _decided, arranged, panel_rows, places_of, play_seconds, player_of

PEOPLE = [{"id": "p1", "name": "NTzz", "names": []}, {"id": "p2", "name": "HoàngTĐ", "names": []},
          {"id": "p3", "name": "Tama", "names": []}]


def row(text, line, hero=None):
    """A row whose head fits that hero and no other."""
    return Row("BLUE", text, line, {hero: 0.8} if hero else {}, 8, line + 30, 44)


def shown(row):
    """The hero a row's head fits well, None when it fits none."""
    hero, fit = max(row.fits.items(), key=lambda f: f[1])
    return hero if fit >= observer_panel.HEAD_SCORE else None


class PlayerOfTest(unittest.TestCase):
    def test_the_team_tag_in_front_of_the_name_is_left_out(self):
        self.assertEqual(player_of("GGL HoangTD", PEOPLE)[0]["id"], "p2")

    def test_digits_the_text_finder_reads_for_letters_still_name_the_player(self):
        self.assertEqual(player_of("GGL NT22", PEOPLE)[0]["id"], "p1")

    def test_a_name_of_no_player_names_nobody(self):
        self.assertIsNone(player_of("GGL Bridget", PEOPLE)[0])


class RowsTest(unittest.TestCase):
    SIZE, LINE = 44, 20

    def setUp(self):
        rng = np.random.default_rng(3)
        self.heads = {hero: cv2.resize(rng.integers(0, 255, (6, 6, 3), np.uint8), (96, 96),
                                       interpolation=cv2.INTER_CUBIC) for hero in ("a", "b", "c")}
        self.kit = observer_panel.PanelKit([])
        for hero, picture in self.heads.items():
            self.kit.heads[hero] = [(picture, None)]

    def rows(self, side, mirrored, heroes=("a", "b"), aside=None, nameless=""):
        """The rows of a panel that shows those heroes under each other, and where their heads stand. aside: how far the
        head of a hero stands from that place; nameless: the heroes whose line gives no name."""
        frame = np.full((400, 600, 3), 60, np.uint8)
        x, lines = 10 if side == "BLUE" else 600 - 10 - self.SIZE, []
        for hero, y in zip(heroes, (100, 200, 300)):
            head = cv2.resize(self.heads[hero], (self.SIZE, self.SIZE), interpolation=cv2.INTER_AREA)
            top, left = y + self.LINE + 4, x + (aside or {}).get(hero, 0)
            frame[top:top + self.SIZE, left:left + self.SIZE] = cv2.flip(head, 1) if mirrored else head
            lines.append((hero, 10 if side == "BLUE" else 490, y, 100, self.LINE))
        unnamed = [("" if hero in nameless else hero, *line) for hero, *line in lines]
        return observer_panel.rows(frame, side, list(heroes), self.kit, unnamed), x

    def test_each_name_line_gets_the_hero_under_it(self):
        for side in ("BLUE", "RED"):
            found, x = self.rows(side, False)

            self.assertEqual([(r.text, shown(r)) for r in found], [("a", "a"), ("b", "b")])
            self.assertTrue(all(abs(r.x - x) <= 2 for r in found))

    def test_a_picture_away_from_the_place_of_the_heads_names_nobody(self):
        found, _ = self.rows("BLUE", False, heroes=("a", "b", "c"), aside={"c": 24})

        self.assertEqual([(r.text, shown(r)) for r in found], [("a", "a"), ("b", "b"), ("c", None)])

    def test_a_line_without_a_name_is_a_row_only_under_a_clear_head(self):
        found, _ = self.rows("RED", False, heroes=("a", "b", "c"), aside={"c": -24}, nameless="bc")

        self.assertEqual([(r.text, shown(r)) for r in found], [("a", "a"), ("", "b")])

    def test_the_mirrored_heads_of_the_red_side_are_named_at_their_place(self):
        found, x = self.rows("RED", True)

        self.assertEqual([(r.text, shown(r)) for r in found], [("a", "a"), ("b", "b")])
        self.assertTrue(all(abs(r.x - x) <= 2 for r in found))


@unittest.skipUnless(os.path.exists(observer_panel.PUNISH_UPGRADED), kept_pictures.PULL)
class UpgradedPunishTest(unittest.TestCase):
    def setUp(self):
        self.upgraded = cv2.imread(observer_panel.PUNISH_UPGRADED)
        green, ring = np.zeros((72, 72, 3), np.uint8), np.zeros((72, 72, 3), np.uint8)
        cv2.circle(green, (36, 36), 20, (120, 200, 60), -1)
        cv2.ellipse(ring, (36, 50), (24, 8), 0, 0, 360, (250, 120, 200), 4)
        icons = {"punish": cv2.imencode(".png", green)[1].tobytes(),
                 "teleport": cv2.imencode(".png", ring)[1].tobytes()}
        with mock.patch.object(observer_panel.catalog, "icon_fetch", icons.__getitem__):
            self.kit = observer_panel.PanelKit([
                {"kind": "spell", "id": "p", "name": "Punish", "code": "trung-tri", "icons": ["punish"]},
                {"kind": "spell", "id": "t", "name": "Teleport", "code": "dich-chuyen", "icons": ["teleport"]}])

    def test_the_upgraded_picture_is_read_as_punish(self):
        area = np.full((44, 44, 3), 25, np.uint8)
        area[5:39, 5:39] = self.upgraded

        ranked = observer_panel._ranked(area, self.kit, "spells", ["p", "t"], (30, 32, 34, 36), 8)

        self.assertEqual(ranked[0][3], "p")
        self.assertGreater(ranked[0][0], 0.9)

    def test_only_punish_has_a_second_picture(self):
        self.assertEqual({spell: len(pictures) for spell, pictures in self.kit.spells.items()}, {"p": 2, "t": 1})


class ArrangedTest(unittest.TestCase):
    CLEAR = {"1": [{"a": 0.9, "b": 0.4, "c": 0.4}] * 2}

    def test_heads_of_unknown_skins_get_the_heroes_that_fit_best_as_a_whole(self):
        # In the first frame row 2 alone looks more like c and row 3 more like b.
        fits = self.CLEAR | {"2": [{"a": 0.4, "b": 0.5, "c": 0.62}, {"a": 0.4, "b": 0.68, "c": 0.4}],
                             "3": [{"a": 0.5, "b": 0.56, "c": 0.5}, {"a": 0.5, "b": 0.45, "c": 0.5}]}

        self.assertEqual(arranged(fits, ["a", "b", "c"]), {"1": "a", "2": "b", "3": "c"})

    def test_rows_that_fit_either_way_round_get_no_hero(self):
        fits = self.CLEAR | {"2": [{"a": 0.4, "b": 0.5, "c": 0.5}] * 2, "3": [{"a": 0.4, "b": 0.5, "c": 0.48}] * 2}

        self.assertEqual(arranged(fits, ["a", "b", "c"]), {"1": "a"})

    def test_a_small_lead_is_not_enough_while_a_row_is_missing(self):
        fits = self.CLEAR | {"2": [{"a": 0.4, "b": 0.6, "c": 0.5}] * 2}

        self.assertEqual(arranged(fits, ["a", "b", "c"]), {"1": "a"})

    def test_a_small_lead_is_not_enough_while_three_heads_fit_no_picture(self):
        fits = self.CLEAR | {"2": [{"a": 0.2, "b": 0.35, "c": 0.32, "d": 0.2}] * 2,
                             "3": [{"a": 0.2, "b": 0.2, "c": 0.35, "d": 0.32}] * 2,
                             "4": [{"a": 0.2, "b": 0.32, "c": 0.2, "d": 0.35}] * 2}

        self.assertEqual(arranged(fits, ["a", "b", "c", "d"]), {"1": "a"})

    def test_a_row_of_one_frame_gets_no_hero(self):
        self.assertEqual(arranged(self.CLEAR | {"2": [{"b": 0.9}]}, ["a", "b", "c"]), {"1": "a"})

    def test_a_row_whose_hero_is_not_known_gets_none(self):
        fits = {0: [{"a": 0.8, "b": 0.3}] * 3, 1: [{"a": 0.3, "b": 0.4}] * 3, 2: [{"a": 0.2, "b": 0.8}] * 3}

        self.assertEqual(arranged(fits, ["a", "b"]), {0: "a", 2: "b"})


class NameLinesTest(unittest.TestCase):
    """A reader that finds the lines given for the picture as it is, then those for its brightest channel."""

    def read(self, *readings):
        found = iter(readings)
        reader = mock.Mock(lines=lambda area: [mock.Mock(text=text, box=(20, y, 100, 20)) for text, y in next(found)])
        return [text for text, *_ in observer_panel.name_lines(np.zeros((1000, 1000, 3), np.uint8), "BLUE", reader)]

    def test_lines_missing_are_read_on_the_brightest_channel(self):
        self.assertEqual(self.read([("GGL NTzz", 0), ("GGL Tama", 400)], [("NTz", 2), ("HoangTD", 200)]),
                         ["GGL NTzz", "HoangTD", "GGL Tama"])

    def test_a_whole_panel_is_read_once(self):
        lines = [(f"Player {name}", 200 * k) for k, name in enumerate("abcde")]

        self.assertEqual(len(self.read(lines)), 5)


class WithOppositeTest(unittest.TestCase):
    OPPOSITE = [("One", 10, 100, 80, 20), ("Two", 10, 190, 60, 20)]

    def test_a_height_without_a_line_takes_the_one_of_the_other_side_without_its_name(self):
        own = [("Three", 500, 104, 90, 20)]

        self.assertEqual(observer_panel.with_opposite(own, self.OPPOSITE, 600), own + [("", 530, 190, 60, 20)])

    def test_a_whole_panel_takes_none(self):
        own = [(name, 500, 300 + 90 * k, 90, 20) for k, name in enumerate("abcde")]

        self.assertEqual(observer_panel.with_opposite(own, self.OPPOSITE, 600), own)


class PlacesOfTest(unittest.TestCase):
    def test_rows_at_one_height_are_one_place_whatever_name_is_read(self):
        rows = [row("GGL NTzz", 100), row("GGL Tama", 190), row("NT2", 103), row("SC", 136), row("Tama", 188)]

        self.assertEqual(places_of(rows), [0, 1, 0, 2, 1])


class PanelRowsTest(unittest.TestCase):
    PANEL = {place: [400 + 85 * place + jitter for jitter in (0, 2, -1)] for place in range(5)}

    def test_a_line_above_the_panel_is_not_one_of_its_rows(self):
        self.assertEqual(sorted(panel_rows(self.PANEL | {7: [138] * 5}, 50)), [0, 1, 2, 3, 4])

    def test_a_line_read_between_two_rows_is_not_one_of_them(self):
        self.assertEqual(sorted(panel_rows(self.PANEL | {7: [448] * 5}, 50)), [0, 1, 2, 3, 4])

    def test_a_sponsor_s_line_does_not_take_the_place_of_a_row_not_read(self):
        lines = {place: seen for place, seen in self.PANEL.items() if place != 1} | {7: [980] * 5}

        self.assertEqual(sorted(panel_rows(lines, 50)), [0, 2, 3, 4])

    def test_a_place_seen_once_is_left_out(self):
        self.assertEqual(sorted(panel_rows({0: [400] * 3, 1: [485] * 3, 7: [900]}, 50)), [0, 1])


class DecidedTest(unittest.TestCase):
    def test_a_reading_needs_two_frames(self):
        self.assertEqual(_decided(Counter({"x": 1})), (None, 1))

    def test_a_reading_needs_most_frames_to_agree(self):
        self.assertEqual(_decided(Counter({"x": 3, "y": 3})), (None, 3))
        self.assertEqual(_decided(Counter({"x": 4, "y": 1})), ("x", 4))


class PlaySecondsTest(unittest.TestCase):
    def test_moments_of_play_skip_the_first_minute_and_count_the_pauses_before_them(self):
        found = {"start": 1000, "lastClock": 630, "pauses": [{"atSeconds": 300, "durationSeconds": 120}]}

        self.assertEqual(play_seconds(found, 3), [1060.0, 1450.0, 1720.0])


class SpellOfTest(unittest.TestCase):
    SIZE = 46

    def setUp(self):
        rng = np.random.default_rng(7)
        # Two round icons with patterns of their own, as coarse as the game's.
        self.icons = {name: cv2.resize(rng.integers(0, 255, (6, 6, 3), np.uint8), (96, 96),
                                       interpolation=cv2.INTER_CUBIC) for name in ("flash", "punish")}
        self.kit = mock.Mock(spells={name: [(icon, None)] for name, icon in self.icons.items()})

    def panel(self, side, spell=None, dimmed=False, across=2.05, share=0.78):
        frame = np.full((300, 400, 3), 60, np.uint8)
        head = Row(side, "name", 80, {"a": 0.9}, 20 if side == "BLUE" else 334, 100, self.SIZE)
        x = int(head.x + self.SIZE / 2 + across * self.SIZE * (1 if side == "BLUE" else -1))
        y, r = head.y + self.SIZE // 2, int(self.SIZE * share / 2)
        if spell:
            icon = cv2.resize(self.icons[spell], (2 * r, 2 * r), interpolation=cv2.INTER_AREA)
            icon = (icon * 0.35).astype(np.uint8) if dimmed else icon
            round_ = np.zeros((2 * r, 2 * r), np.uint8)
            cv2.circle(round_, (r, r), r - 1, 1, -1)
            place = frame[y - r:y + r, x - r:x + r]
            place[round_ > 0] = icon[round_ > 0]
            if dimmed:
                cv2.circle(frame, (x, y), r, (220, 200, 120), 2)
        return frame, head

    def spell(self, frame, head, across=2.05):
        return observer_panel.spell_of(observer_panel.spells_at(frame, head, self.kit, self.SIZE, across))

    def test_the_spell_beside_the_head_is_read_on_both_sides(self):
        for side in ("BLUE", "RED"):
            frame, head = self.panel(side, "punish")

            self.assertEqual(self.spell(frame, head), "punish")

    def test_an_icon_drawn_small_in_its_circle_is_read(self):
        frame, head = self.panel("BLUE", "punish", share=0.6)

        self.assertEqual(self.spell(frame, head), "punish")

    def test_a_spell_right_after_the_head_is_read_at_its_own_place(self):
        for side in ("BLUE", "RED"):
            frame, head = self.panel(side, "punish", across=1.2)

            self.assertEqual(self.spell(frame, head, 1.2), "punish")

    def test_a_spell_on_cooldown_is_read_under_its_ring(self):
        frame, head = self.panel("RED", "punish", dimmed=True)

        self.assertEqual(self.spell(frame, head), "punish")

    def test_an_empty_place_reads_no_spell(self):
        frame, head = self.panel("BLUE")

        self.assertIsNone(self.spell(frame, head))


class EmblemTest(unittest.TestCase):
    SIZE = 48
    SHAPES = {"shield": [(20, 12), (76, 12), (76, 56), (48, 88), (20, 56)],
              "fan": [(40, 88), (8, 20), (48, 6), (88, 20), (56, 88)],
              "sword": [(42, 6), (54, 6), (54, 30), (78, 30), (78, 42), (54, 42), (54, 90), (42, 90), (42, 42),
                        (18, 42), (18, 30), (42, 30)]}

    def setUp(self):
        # Three shapes of one gold, lit alike: only their outlines tell them apart.
        self.kit = observer_panel.PanelKit([])
        light = np.linspace(0.55, 1.0, 96)[:, None, None]
        picture = (np.full((96, 96, 3), (40, 180, 250)) * light).astype(np.uint8)
        for emblem, shape in self.SHAPES.items():
            mask = np.zeros((96, 96), np.uint8)
            cv2.fillPoly(mask, [np.array(shape)], 255)
            self.kit.emblems[emblem] = [(picture, mask)]

    def part(self, side, emblem=None, across=1.05, down=0.0, share=0.93, circle=False):
        """What stands around a row that shows that emblem there."""
        rng = np.random.default_rng(5)
        frame = np.full((400, 900, 3), (70, 60, 55), np.uint8) + rng.integers(0, 6, (400, 900, 3), np.uint8)
        row = Row(side, "name", 170, {"a": 0.9}, 120 if side == "BLUE" else 732, 200, self.SIZE)
        way = 1 if side == "BLUE" else -1
        x = int(row.x + self.SIZE / 2 + across * self.SIZE * way)
        y, edge = int(row.y + self.SIZE / 2 + down * self.SIZE), int(share * self.SIZE)
        if circle:
            cv2.circle(frame, (x, y), int(0.56 * edge), (0, 0, 0), -1)
            cv2.circle(frame, (x, y), int(0.56 * edge), (255, 255, 255), 2)
        if emblem:
            picture, mask = self.kit.emblems[emblem][0]
            left, top = x - edge // 2, y - edge // 2
            place = frame[top:top + edge, left:left + edge]
            shown_ = cv2.resize(mask, (edge, edge), interpolation=cv2.INTER_AREA) > 127
            place[shown_] = cv2.resize(picture, (edge, edge), interpolation=cv2.INTER_AREA)[shown_]
        return observer_panel.around(frame, row, self.SIZE)

    def read(self, emblems, **how):
        """The emblems read on two frames of a panel: side and hero -> emblem."""
        parts = {(side, hero): [self.part(side, emblem, **how)] * 2 for (side, hero), emblem in emblems.items()}
        return {key: emblem for key, (emblem, _) in observer_panel.emblems_of(parts, self.kit).items()}

    def test_emblems_of_one_colour_are_told_apart_by_their_outline(self):
        emblems = {("BLUE", "a"): "shield", ("BLUE", "b"): "fan", ("RED", "c"): "sword", ("RED", "d"): "shield"}

        self.assertEqual(self.read(emblems), emblems)

    def test_emblems_in_the_broadcaster_s_circles_are_found_wherever_they_stand(self):
        emblems = {("BLUE", "a"): "shield", ("BLUE", "b"): "fan", ("RED", "c"): "sword", ("RED", "d"): "fan"}
        for across, down in ((2.8, -0.4), (-1.15, -0.2)):
            with self.subTest(across=across):
                self.assertEqual(self.read(emblems, across=across, down=down, share=0.8, circle=True), emblems)

    def test_a_panel_without_emblems_reads_none(self):
        self.assertEqual(self.read({("BLUE", "a"): None, ("BLUE", "b"): None, ("RED", "c"): None}), {})


class PlaceOfTest(unittest.TestCase):
    def test_the_place_where_the_icons_stand_out_is_the_place_of_the_spells(self):
        self.assertEqual(observer_panel.place_of({2.05: [0.05, 0.1, 0.08], 1.2: [0.3, 0.28, 0.02]}), 1.2)

    def test_no_place_is_taken_when_no_icon_stands_out(self):
        self.assertIsNone(observer_panel.place_of({2.05: [0.11, 0.1], 1.2: [0.05, 0.06]}))

    def test_a_game_without_the_panel_has_no_place(self):
        self.assertIsNone(observer_panel.place_of({2.05: [], 1.2: []}))


class ReadTest(unittest.TestCase):
    def read(self, frames, with_icons=False, icons=None, allowed=None):
        def rows(frame, side, hero_ids, kit, names):
            return [r for r in frame.rows if r.side == side]

        kit = mock.Mock(codes={}, names={"s1": "Spell"})
        frames = [mock.Mock(rows=frame, shape=(1080, 1920, 3)) for frame in frames]
        with mock.patch.object(observer_panel, "rows", rows), \
                mock.patch.object(observer_panel, "name_lines", lambda *_: []), \
                mock.patch.object(observer_panel, "icons_of",
                                  lambda frame, r, kit, size, allowed: icons(allowed) if callable(icons)
                                  else icons or {"spells": {}}):
            return observer_panel.read(((k, f) for k, f in enumerate(frames)), {"BLUE": ["a", "b"]},
                                       {"BLUE": PEOPLE}, kit, None, with_icons, allowed)

    def test_each_hero_gets_the_player_most_frames_read_over_it(self):
        frame = [row("GGL NTzz", 100, "a"), row("GGL Tama", 190, "b")]

        result = self.read([frame, frame, [row("GGL Tama", 100, "a")]])

        self.assertEqual({p["heroId"]: p["playerId"] for p in result["players"]}, {"a": "p1", "b": "p3"})

    def test_a_player_read_on_two_heroes_is_left_out(self):
        frame = [row("GGL NTzz", 100, "a"), row("GGL NTzz", 190, "b")]

        self.assertEqual(self.read([frame, frame])["players"], [])

    def test_spells_are_read_only_when_asked(self):
        frame = [row("GGL NTzz", 100, "a")]

        shown = {"spells": {2.05: [(0.9, "s1"), (0.5, "s2")], 1.2: [(0.4, "s2"), (0.35, "s1")]}}

        self.assertEqual(self.read([frame, frame], False, shown)["spells"], [])
        self.assertEqual(self.read([frame, frame], True, shown)["spells"],
                         [{"side": "BLUE", "heroId": "a", "id": "s1", "name": "Spell", "votes": 2}])

    def test_what_stands_beside_the_spells_place_is_not_read_as_a_spell(self):
        frame = [row("GGL NTzz", 100, "a"), row("GGL Tama", 190, "b")]
        # The dot of the ultimate passes for a spell at the far place, less clearly than the spell at the near one.
        shown = {"spells": {2.05: [(0.6, "s2"), (0.5, "s1")], 1.2: [(0.9, "s1"), (0.6, "s2")]}}

        self.assertEqual({s["id"] for s in self.read([frame, frame], True, shown)["spells"]}, {"s1"})

    def test_no_spell_is_read_where_no_icon_stands_out(self):
        frame = [row("GGL NTzz", 100, "a")]
        shown = {"spells": {2.05: [(0.6, "s2"), (0.5, "s1")], 1.2: [(0.5, "s1"), (0.45, "s2")]}}

        result = self.read([frame, frame], True, shown)

        self.assertEqual(result["spells"], [])
        self.assertIn("no spells: no icon stands out at a known place of the panel", result["notes"])


    def test_the_spells_of_the_game_s_patch_reach_the_icon_matcher(self):
        frame = [row("GGL NTzz", 100, "a")]
        heard = []

        def icons(allowed):
            heard.append(allowed)
            return {"spells": {2.05: [(0.9, "s1")]}}

        self.read([frame], True, icons, {"s1"})

        self.assertEqual(heard, [{"s1"}])


class CandidatesTest(unittest.TestCase):
    KIT = mock.Mock(spells={"flash": [1], "purify": [1], "teleport": [1]}, emblems={"e1": [1]})

    def test_spells_the_patch_lacks_are_not_matched(self):
        self.assertEqual(observer_panel.candidates(self.KIT, "spells", {"flash", "purify"}), ["flash", "purify"])

    def test_every_spell_is_matched_when_the_patch_is_not_known(self):
        self.assertEqual(observer_panel.candidates(self.KIT, "spells"), ["flash", "purify", "teleport"])

    def test_emblems_are_never_narrowed(self):
        self.assertEqual(observer_panel.candidates(self.KIT, "emblems", {"flash"}), ["e1"])


if __name__ == "__main__":
    unittest.main()
