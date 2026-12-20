import unittest
from collections import Counter
from unittest import mock

import cv2
import numpy as np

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

    def panel(self, side, spell=None, dimmed=False):
        frame = np.full((300, 400, 3), 60, np.uint8)
        head = Row(side, "name", 80, "a", 20 if side == "BLUE" else 334, 100, self.SIZE, 0.9)
        x = int(head.x + self.SIZE / 2 + observer_panel.SPELL_ACROSS * self.SIZE * (1 if side == "BLUE" else -1))
        y, r = head.y + self.SIZE // 2, 19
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

    def test_the_spell_beside_the_head_is_read_on_both_sides(self):
        for side in ("BLUE", "RED"):
            frame, head = self.panel(side, "punish")

            self.assertEqual(observer_panel.spell_of(frame, head, self.kit, self.SIZE), "punish")

    def test_a_spell_on_cooldown_is_read_under_its_ring(self):
        frame, head = self.panel("RED", "punish", dimmed=True)

        self.assertEqual(observer_panel.spell_of(frame, head, self.kit, self.SIZE), "punish")

    def test_an_empty_place_reads_no_spell(self):
        frame, head = self.panel("BLUE")

        self.assertIsNone(observer_panel.spell_of(frame, head, self.kit, self.SIZE))


class ReadTest(unittest.TestCase):
    def read(self, frames, with_icons=False, icons=None):
        def rows(frame, side, hero_ids, kit, text_reader):
            return [r for r in frame if r.side == side]

        kit = mock.Mock(codes={}, names={"s1": "Spell"})
        with mock.patch.object(observer_panel, "rows", rows), \
                mock.patch.object(observer_panel, "icons_of", lambda frame, r, kit, size: icons or {}):
            return observer_panel.read(((k, f) for k, f in enumerate(frames)), {"BLUE": ["a", "b"]},
                                       {"BLUE": PEOPLE}, kit, None, with_icons)

    def test_each_hero_gets_the_player_most_frames_read_over_it(self):
        frame = [row("GGL NTzz", 100, "a"), row("GGL Tama", 190, "b")]

        result = self.read([frame, frame, [row("GGL Tama", 100, "a")]])

        self.assertEqual({p["heroId"]: p["playerId"] for p in result["players"]}, {"a": "p1", "b": "p3"})

    def test_a_player_read_on_two_heroes_is_left_out(self):
        frame = [row("GGL NTzz", 100, "a"), row("GGL NTzz", 190, "b")]

        self.assertEqual(self.read([frame, frame])["players"], [])

    def test_spells_are_read_only_when_asked(self):
        frame = [row("GGL NTzz", 100, "a")]

        self.assertEqual(self.read([frame, frame], False, {"spells": "s1"})["spells"], [])
        self.assertEqual(self.read([frame, frame], True, {"spells": "s1"})["spells"],
                         [{"side": "BLUE", "heroId": "a", "id": "s1", "name": "Spell", "votes": 2}])


if __name__ == "__main__":
    unittest.main()
