import json
import os
import shutil
import tempfile
import unittest
from unittest import mock

import paths
import run_running


def game(gid, video=None, at=0, start=None, year=2026):
    content = {"sourceUrl": f"https://www.youtube.com/watch?v={video}&t=10" if video else None}
    if start is not None:
        content["sourceTimestampSeconds"] = start
    return {"id": gid, "scheduledAt": at, "year": year, "content": content}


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

    def test_a_game_before_2026_is_left_to_the_readers_of_the_server_and_the_laptop(self):
        todo = run_running.pending([game("a1", "AAAAAAAAAAA", year=2025), game("a2", "AAAAAAAAAAA", year=None)],
                                   never_read)

        self.assertEqual(todo, [])

    def test_a_game_read_by_a_run_before_is_left(self):
        todo = run_running.pending([game("a1", "AAAAAAAAAAA"), game("a2", "AAAAAAAAAAA")], lambda gid: gid == "a1")

        self.assertEqual([g["id"] for g in todo[0][1]], ["a2"])


class ShareTest(unittest.TestCase):
    def test_the_videos_go_to_the_accounts_in_turn_earliest_first(self):
        todo = [("V1", []), ("V2", []), ("V3", []), ("V4", [])]

        jobs = run_running.share(todo, [1, 2, 3])

        self.assertEqual(jobs, [{"account": 1, "videos": "V1,V4"}, {"account": 2, "videos": "V2"},
                                {"account": 3, "videos": "V3"}])

    def test_an_account_without_a_video_gets_no_job(self):
        jobs = run_running.share([("V1", [])], [1, 2, 3])

        self.assertEqual(jobs, [{"account": 1, "videos": "V1"}])

    def test_the_plan_is_written_for_github_actions(self):
        folder = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, folder)
        output = os.path.join(folder, "output")
        rows = [game("a1", "AAAAAAAAAAA", 100), game("b1", "BBBBBBBBBBB", 200)]

        run_running.plan(rows, [2, 3], output)

        with open(output, encoding="utf-8") as handle:
            lines = dict(line.rstrip("\n").split("=", 1) for line in handle)
        self.assertEqual(json.loads(lines["matrix"]), {"include": [{"account": 2, "videos": "AAAAAAAAAAA"},
                                                                   {"account": 3, "videos": "BBBBBBBBBBB"}]})
        self.assertEqual(lines["jobs"], "2")


class FillsTest(unittest.TestCase):
    def setUp(self):
        self.out = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.out)
        for p in [mock.patch.object(paths, "OUT", self.out),
                  mock.patch.object(run_running, "SUMMARY", os.path.join(self.out, "summary.json")),
                  mock.patch.dict(os.environ, {"GITHUB_STEP_SUMMARY": ""})]:
            p.start()
            self.addCleanup(p.stop)

    def keep(self, account, run, **part):
        summary = {"account": account, "run": run, "started": "2026-12-14T09:00:00+00:00", "videos": [],
                   "stopped": None, **part}
        with open(os.path.join(self.out, f"summary-{account}.json"), "w", encoding="utf-8") as handle:
            json.dump(summary, handle)

    def test_only_the_accounts_of_this_run_are_put_together(self):
        self.keep("1", "77", videos=[{"video": "V1", "games": 2, "status": "is_live"}], left=1)
        self.keep("2", "77", stopped="YouTube refused V2 (account 2): Sign in", left=2)
        self.keep("3", "76", videos=[{"video": "OLD", "games": 1, "status": "is_live"}])

        with mock.patch.object(run_running, "RUN", "77"):
            summary = run_running.fills([], run_running.kept_summaries())

        self.assertEqual(summary["accounts"], ["1", "2"])
        self.assertEqual([v["video"] for v in summary["videos"]], ["V1"])
        self.assertEqual((summary["left"], summary["stopped"]), (3, "YouTube refused V2 (account 2): Sign in"))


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
