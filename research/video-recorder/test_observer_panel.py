import unittest
from collections import Counter
from unittest import mock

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


class ReadTest(unittest.TestCase):
    def read(self, frames, with_icons=False, icons=None, allowed=None):
        def rows(frame, side, hero_ids, kit, text_reader):
            return [r for r in frame if r.side == side]

        kit = mock.Mock(codes={}, names={"s1": "Spell"})
        with mock.patch.object(observer_panel, "rows", rows), \
                mock.patch.object(observer_panel, "icons_of",
                                  lambda frame, r, kit, size, allowed: icons(allowed) if callable(icons) else icons or {}):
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

        self.assertEqual(self.read([frame, frame], False, {"spells": "s1"})["spells"], [])
        self.assertEqual(self.read([frame, frame], True, {"spells": "s1"})["spells"],
                         [{"side": "BLUE", "heroId": "a", "id": "s1", "name": "Spell", "votes": 2}])


    def test_the_spells_of_the_game_s_patch_reach_the_icon_matcher(self):
        frame = [row("GGL NTzz", 100, "a")]
        heard = []

        def icons(allowed):
            heard.append(allowed)
            return {"spells": "s1"}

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
