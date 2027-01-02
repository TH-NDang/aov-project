import json
import os
import tempfile
import unittest
from unittest import mock

import numpy as np

import games
import kept_frames
import run_fights


def clock(value):
    return {"clock": value, "blue": {}, "red": {}}


class ClocksTest(unittest.TestCase):
    def test_a_replay_is_left_out_and_an_unread_clock_taken_from_the_video(self):
        seconds, shift = run_fights.clocks([clock(20), clock(None), clock(130), clock(65)], [20, 35, 50, 65])

        self.assertEqual((seconds, shift), ([20, 35, None, 65], 0))

    def test_a_start_recorded_wrong_moves_every_frame(self):
        seconds, shift = run_fights.clocks([clock(29), clock(44), clock(59), clock(None)], [20, 35, 50, 65])

        self.assertEqual((seconds, shift), ([29, 44, 59, 74], 9))

    def test_a_clock_that_lost_a_digit_of_its_minutes_is_no_replay(self):
        seconds, _ = run_fights.clocks([clock(680), clock(95), clock(710)], [680, 695, 710])

        self.assertEqual(seconds, [680, 695, 710])


class StraysTest(unittest.TestCase):
    def strays(self, *read):
        rows, expected = [clock(c) for c in read], [20.0 + 15 * i for i in range(len(read))]
        seconds, _ = run_fights.clocks(rows, expected)
        return run_fights.strays(rows, expected, seconds, [3000 + e for e in expected])

    def test_a_clock_that_runs_on_elsewhere_tells_of_a_missing_pause(self):
        self.assertEqual(self.strays(160, 175, None, 205, 80, 95, 110, 125, 140),
                         [{"from": 3020, "to": 3065, "off": 140}])

    def test_a_replay_does_not(self):
        self.assertEqual(self.strays(20, 35, 50, 30, 80, 60, 110), [])


class FinalNumbersTest(unittest.TestCase):
    full = [{"stats": {"kills": k}} for k in (1, 2, 3, 0, 4)]

    def game(self, tournament="Arena of Valor International Championship 2026", **red):
        return {"tournament": tournament, "content": {"winner": "RED", "sides": [
            {"side": "BLUE", "participants": self.full, "stats": {"towers": 2}},
            {"side": "RED", "participants": self.full[:4] + [{}], "stats": red or None}]}}

    def test_a_team_without_all_five_players_has_the_kills_of_the_stats_screen(self):
        self.assertEqual(run_fights.final_kills(self.game()), {"BLUE": 10, "RED": None})
        self.assertEqual(run_fights.final_kills(self.game(kills=12)), {"BLUE": 10, "RED": 12})

    def test_the_winners_towers_may_count_the_base(self):
        self.assertEqual(run_fights.final_towers(self.game(towers=8)), {"BLUE": 2, "RED": 7})

    def test_a_screen_that_is_misread_now_and_then_says_nothing(self):
        game = self.game("Garena Challenger Series Summer 2026", kills=12, towers=8)

        self.assertEqual(run_fights.final_kills(game), {"BLUE": 10, "RED": None})
        self.assertEqual(run_fights.final_towers(game), {"BLUE": None, "RED": None})


class WhereTest(unittest.TestCase):
    def test_frames_of_the_fight_tell_its_place(self):
        mid = [("BLUE", 50, 50, 1), ("RED", 53, 49, 1)]
        base = [("BLUE", 8, 92, 1), ("RED", 10, 90, 1), ("RED", 9, 93, 1)]
        where = run_fights.where_of([(300, mid), (400, base)])

        self.assertEqual((where(295, 310), where(390, 405), where(340, 350)), ("duong-giua", "nha-xanh", None))


class WantedTest(unittest.TestCase):
    def wanted(self, timeline, kept, reading=None, again=False):
        with tempfile.TemporaryDirectory() as out, mock.patch.object(run_fights, "OUT", out), \
                mock.patch.object(kept_frames, "has", lambda _: kept):
            if reading is not None:
                with open(os.path.join(out, "game.json"), "w", encoding="utf-8") as handle:
                    json.dump(reading, handle)
            return run_fights.wanted({"id": "game", "content": {"timeline": timeline}}, again=again)

    def test_objectives_alone_are_read_from_kept_frames_only(self):
        fights = {"fights": [{"id": "auto-1"}]}

        self.assertEqual([self.wanted(fights, kept) for kept in (True, False)], [True, False])
        self.assertFalse(self.wanted({**fights, "events": [{"id": "auto-1", "atSeconds": 130}]}, kept=True))

    def test_an_old_reading_that_ends_before_the_bosses_come_is_read_on(self):
        content = {"durationSeconds": 1200, "timeline": {"events": [{"id": "v1", "atSeconds": 880}]}}

        self.assertTrue(games.lacks_objectives(content))
        self.assertFalse(games.lacks_objectives({**content, "durationSeconds": 890}))
        content["timeline"]["events"].append({"id": "v2", "atSeconds": 1100})
        self.assertFalse(games.lacks_objectives(content))

    def test_a_reading_without_objectives_is_made_anew_where_its_frames_are_kept(self):
        old, new = {"status": "OK", "fights": []}, {"status": "OK", "fights": [], "objectives": []}

        self.assertEqual([self.wanted({}, True, old), self.wanted({}, False, old), self.wanted({}, True, new)],
                         [True, False, False])


    def test_a_game_read_before_is_read_again_from_kept_frames_when_asked(self):
        whole = {"fights": [{"id": "auto-1"}], "events": [{"id": "auto-o1", "atSeconds": 130}]}
        read = {"status": "OK", "fights": whole["fights"], "objectives": whole["events"]}

        self.assertTrue(self.wanted(whole, True, read, again=True))
        self.assertEqual([self.wanted(whole, True, read), self.wanted(whole, False, read, again=True),
                          self.wanted(whole, True, again=True)], [False, False, False])


class ToldBeforeTest(unittest.TestCase):
    def test_every_earlier_reading_is_remembered(self):
        first = {"fights": [{"id": "auto-1"}]}
        told = run_fights.told_before(first)

        self.assertEqual(told, [{"fights": first["fights"], "objectives": []}])
        self.assertEqual(run_fights.told_before({"fights": [], "objectives": [{"id": "auto-o1"}], "told": told}),
                         [*told, {"fights": [], "objectives": [{"id": "auto-o1"}]}])
        self.assertEqual(run_fights.told_before(None), [])


class KeptFramesTest(unittest.TestCase):
    def test_keeps_the_parts_a_fight_is_read_from(self):
        frame = np.zeros((1080, 1920, 3), np.uint8)
        frame[100:120, 950:970] = 255
        with tempfile.TemporaryDirectory() as root, mock.patch.object(kept_frames, "FRAMES", root):
            self.assertFalse(kept_frames.has("game"))
            for t in (35.04, 20):
                kept_frames.keep("game", t, frame)
            kept = list(kept_frames.load("game"))

        self.assertEqual([t for t, _ in kept], [20.0, 35.0])
        self.assertGreater(kept_frames.part(kept[0][1], "bar")[110, 960 - 528, 0], 200)


if __name__ == "__main__":
    unittest.main()
