import os
import unittest
from collections import Counter
from unittest import mock

import cv2
import numpy as np

import kept_pictures
import observer_panel
from observer_panel import Row, _decided, play_seconds, player_of, settle

PEOPLE = [{"id": "p1", "name": "NTzz", "names": []}, {"id": "p2", "name": "HoàngTĐ", "names": []},
          {"id": "p3", "name": "Tama", "names": []}]


def row(text, line, hero=None, x=8, y=None, size=44):
    return Row("BLUE", text, line, hero, x, line + 30 if y is None else y, size if hero else 0, 0.8 if hero else 0.0)


def named(text):
    return player_of(text, PEOPLE)[0] is not None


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
                                       interpolation=cv2.INTER_CUBIC) for hero in ("a", "b")}
        self.kit = observer_panel.PanelKit([])
        for hero, picture in self.heads.items():
            self.kit.heads[hero] = [(picture, None)]

    def rows(self, side, mirrored):
        """The rows of a panel that shows hero a over hero b, and where their heads stand."""
        frame = np.full((400, 600, 3), 60, np.uint8)
        x, lines = 10 if side == "BLUE" else 600 - 10 - self.SIZE, []
        for hero, y in (("a", 100), ("b", 200)):
            head = cv2.resize(self.heads[hero], (self.SIZE, self.SIZE), interpolation=cv2.INTER_AREA)
            top = y + self.LINE + 4
            frame[top:top + self.SIZE, x:x + self.SIZE] = cv2.flip(head, 1) if mirrored else head
            lines.append((hero, 10 if side == "BLUE" else 490, y, 100, self.LINE))
        with mock.patch.object(observer_panel, "name_lines", lambda *_: lines):
            return observer_panel.rows(frame, side, ["a", "b"], self.kit, None), x

    def test_each_name_line_gets_the_hero_under_it(self):
        for side in ("BLUE", "RED"):
            found, x = self.rows(side, False)

            self.assertEqual([(r.text, r.hero) for r in found], [("a", "a"), ("b", "b")])
            self.assertTrue(all(abs(r.x - x) <= 2 for r in found))

    def test_the_mirrored_heads_of_the_red_side_are_named_at_their_place(self):
        found, x = self.rows("RED", True)

        self.assertEqual([(r.text, r.hero) for r in found], [("a", "a"), ("b", "b")])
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


class SettleTest(unittest.TestCase):
    def test_the_one_hero_left_goes_to_the_one_name_left(self):
        rows = [row("GGL NTzz", 100, "a"), row("GGL HoangTD", 190, "b"), row("GGL x1", 280, "c"),
                row("GGL Tama", 370), row("GGL x2", 460, "e")]

        settled = settle(rows, ["a", "b", "c", "d", "e"], named)

        self.assertEqual([r.hero for r in settled], ["a", "b", "c", "d", "e"])
        self.assertEqual((settled[3].y, settled[3].size), (400, 44))

    def test_two_rows_without_a_head_get_no_hero(self):
        rows = [row("GGL NTzz", 100, "a"), row("GGL HoangTD", 190), row("GGL Tama", 280), row("x", 370, "d")]

        self.assertEqual([r.hero for r in settle(rows, ["a", "b", "c", "d"], named)], ["a", "d"])

    def test_a_line_that_names_no_player_gets_no_hero(self):
        rows = [row("GGL NTzz", 100, "a"), row("GGL Bridget", 190)]

        self.assertEqual([r.hero for r in settle(rows, ["a", "b"], named)], ["a"])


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

    def panel(self, side, spell=None, dimmed=False, across=2.05):
        frame = np.full((300, 400, 3), 60, np.uint8)
        head = Row(side, "name", 80, "a", 20 if side == "BLUE" else 334, 100, self.SIZE, 0.9)
        x = int(head.x + self.SIZE / 2 + across * self.SIZE * (1 if side == "BLUE" else -1))
        y, r = head.y + self.SIZE // 2, int(self.SIZE * observer_panel.SPELL_PLACES[across][1] / 2)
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


class PlaceOfTest(unittest.TestCase):
    def test_the_place_where_the_icons_stand_out_is_the_place_of_the_spells(self):
        self.assertEqual(observer_panel.place_of({2.05: [0.05, 0.1, 0.08], 1.2: [0.3, 0.28, 0.02]}), 1.2)

    def test_no_place_is_taken_when_no_icon_stands_out(self):
        self.assertIsNone(observer_panel.place_of({2.05: [0.11, 0.1], 1.2: [0.05, 0.06]}))

    def test_a_game_without_the_panel_has_no_place(self):
        self.assertIsNone(observer_panel.place_of({2.05: [], 1.2: []}))


class ReadTest(unittest.TestCase):
    def read(self, frames, with_icons=False, icons=None, allowed=None):
        def rows(frame, side, hero_ids, kit, text_reader):
            return [r for r in frame if r.side == side]

        kit = mock.Mock(codes={}, names={"s1": "Spell"})
        with mock.patch.object(observer_panel, "rows", rows), \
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
