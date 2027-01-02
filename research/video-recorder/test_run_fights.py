import tempfile
import unittest
from unittest import mock

import numpy as np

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


class FinalKillsTest(unittest.TestCase):
    def test_a_team_without_all_five_players_has_no_total(self):
        full = [{"stats": {"kills": k}} for k in (1, 2, 3, 0, 4)]
        content = {"sides": [{"side": "BLUE", "participants": full}, {"side": "RED", "participants": full[:4] + [{}]}]}

        self.assertEqual(run_fights.final_kills(content), {"BLUE": 10, "RED": None})


class WhereTest(unittest.TestCase):
    def test_frames_of_the_fight_tell_its_place(self):
        mid = [("BLUE", 50, 50, 1), ("RED", 53, 49, 1)]
        base = [("BLUE", 8, 92, 1), ("RED", 10, 90, 1), ("RED", 9, 93, 1)]
        where = run_fights.where_of([(300, mid), (400, base)])

        self.assertEqual((where(295, 310), where(390, 405), where(340, 350)), ("duong-giua", "nha-xanh", None))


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
