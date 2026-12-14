import unittest

import run_running


def game(gid, video=None, at=0, start=None):
    content = {"sourceUrl": f"https://www.youtube.com/watch?v={video}&t=10" if video else None}
    if start is not None:
        content["sourceTimestampSeconds"] = start
    return {"id": gid, "scheduledAt": at, "content": content}


def never_read(_):
    return False


class PendingTest(unittest.TestCase):
    def test_games_of_one_video_are_read_together_earliest_video_first(self):
        rows = [game("b1", "BBBBBBBBBBB", 200), game("a1", "AAAAAAAAAAA", 100), game("b2", "BBBBBBBBBBB", 300)]

        todo = run_running.pending(rows, never_read)

        self.assertEqual([(v, [g["id"] for g in gs]) for v, gs in todo],
                         [("AAAAAAAAAAA", ["a1"]), ("BBBBBBBBBBB", ["b1", "b2"])])

    def test_a_game_with_a_start_in_its_video_is_not_read_again(self):
        todo = run_running.pending([game("a1", "AAAAAAAAAAA", start=95)], never_read)

        self.assertEqual(todo, [])

    def test_a_game_without_a_video_waits(self):
        todo = run_running.pending([game("a1")], never_read)

        self.assertEqual(todo, [])

    def test_a_game_read_by_a_run_before_is_left(self):
        todo = run_running.pending([game("a1", "AAAAAAAAAAA"), game("a2", "AAAAAAAAAAA")], lambda gid: gid == "a1")

        self.assertEqual([g["id"] for g in todo[0][1]], ["a2"])


class TableTest(unittest.TestCase):
    def test_the_job_summary_counts_games_and_says_why_the_run_stopped(self):
        text = run_running.table({
            "tournaments": {"AIC 2026": {"games": 12, "waiting": 4}},
            "videos": [{"video": "AAAAAAAAAAA", "games": 3, "status": "read", "ok": 2, "errors": 1, "notFound": 0},
                       {"video": "BBBBBBBBBBB", "games": 1, "status": "is_live"}],
            "fills": 2, "left": 1, "stopped": "YouTube refused CCCCCCCCCCC: Sign in"})

        self.assertIn("- AIC 2026: 12 games, 4 waiting for a reading", text)
        self.assertIn("| AAAAAAAAAAA | 3 | 2 read, 1 failed, 0 not found in the video |", text)
        self.assertIn("| BBBBBBBBBBB | 1 | is_live |", text)
        self.assertIn("Stopped: YouTube refused CCCCCCCCCCC: Sign in", text)


if __name__ == "__main__":
    unittest.main()
