import unittest

from scan import games_in, match

STEP = 60


def play(start, until_clock, pauses=(), step=STEP, video_from=0, video_to=None):
    """Readings every `step` video seconds of a game that starts at video second `start`, with pauses
    [(clock, seconds)]: [video second, clock or None, text]."""
    rows = []
    t = video_from + step / 2
    end = video_to if video_to is not None else start + until_clock + sum(s for _, s in pauses) + 30
    while t < end:
        clock, shift = None, start
        for at, seconds in pauses:
            if t - shift >= at + seconds:
                shift += seconds
            elif t - shift >= at:
                clock = at
                break
        else:
            clock = t - shift
        if clock is not None and not 0 <= clock <= until_clock:
            clock = None
        rows.append([t, clock, ""])
        t += step
    return rows


class GamesInTest(unittest.TestCase):
    def test_two_games_of_a_video_are_found_with_their_starts(self):
        rows = play(600, 900, video_to=1700) + play(2400, 1100, video_from=1700)

        found = games_in(rows, STEP)

        self.assertEqual([(g["start"], g["pauses"]) for g in found], [(600, []), (2400, [])])

    def test_a_pause_is_found_at_the_frozen_clock(self):
        rows = play(600, 1000, pauses=[(400, 300)])

        found = games_in(rows, STEP)

        self.assertEqual(len(found), 1)
        self.assertEqual(found[0]["start"], 600)
        self.assertEqual([(p["atSeconds"], p["durationSeconds"], p["sure"]) for p in found[0]["pauses"]],
                         [(400, 300, True)])

    def test_a_replay_read_once_is_not_a_game(self):
        rows = play(600, 900) + [[2000.0, 300, ""]]

        self.assertEqual(len(games_in(sorted(rows), STEP)), 1)


class MatchTest(unittest.TestCase):
    def test_games_pair_by_duration_and_a_missing_video_game_is_skipped(self):
        found = [{"start": 600, "lastClock": 880}, {"start": 3000, "lastClock": 1150}]
        db = [{"id": "a", "content": {"durationSeconds": 910}}, {"id": "b", "content": {"durationSeconds": 700}},
              {"id": "c", "content": {"durationSeconds": 1190}}]

        pairs = match(found, db, STEP)

        self.assertEqual([(f and f["start"], d and d["id"]) for f, d in pairs], [(600, "a"), (None, "b"), (3000, "c")])


if __name__ == "__main__":
    unittest.main()
