import json
import os
import shutil
import tarfile
import tempfile
import unittest
from unittest import mock

import exchange
import paths


class MemoryBucket:
    """A bucket kept in memory, with the calls of r2.Bucket."""

    def __init__(self):
        self.objects: dict[str, bytes] = {}

    def put(self, key, path, content_type="application/gzip"):
        with open(path, "rb") as handle:
            self.objects[key] = handle.read()

    def get(self, key, path):
        if key not in self.objects:
            return False
        with open(path, "wb") as handle:
            handle.write(self.objects[key])
        return True


def write(path, text=""):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as handle:
        handle.write(text)


def names_in(data: bytes) -> set[str]:
    folder = tempfile.mkdtemp()
    try:
        archive = os.path.join(folder, "a.tar.gz")
        with open(archive, "wb") as handle:
            handle.write(data)
        with tarfile.open(archive) as tar:
            return {m.name for m in tar.getmembers() if m.isfile()}
    finally:
        shutil.rmtree(folder)


class Folders(unittest.TestCase):
    def setUp(self):
        self.data = tempfile.mkdtemp()
        patches = [mock.patch.object(paths, "DATA", self.data),
                   mock.patch.object(paths, "OUT", os.path.join(self.data, "out")),
                   mock.patch.object(paths, "CACHE", os.path.join(self.data, "cache"))]
        for p in patches:
            p.start()
            self.addCleanup(p.stop)
        self.addCleanup(shutil.rmtree, self.data)
        self.bucket = MemoryBucket()

    def sent(self, games):
        write(os.path.join(self.data, exchange.GAMES), json.dumps(games))


class UnpackTest(Folders):
    def test_an_archive_comes_back_as_it_was_packed(self):
        write(os.path.join(self.data, "a", "b.txt"), "b")
        archive = os.path.join(self.data, "x.tar.gz")
        exchange._pack(archive, {"a/b.txt": os.path.join(self.data, "a", "b.txt")})

        names = exchange._unpack(archive, os.path.join(self.data, "into"))

        self.assertEqual(names, ["a/b.txt"])
        with open(os.path.join(self.data, "into", "a", "b.txt"), encoding="utf-8") as handle:
            self.assertEqual(handle.read(), "b")

    def test_an_entry_leaving_the_folder_is_refused(self):
        write(os.path.join(self.data, "b.txt"), "b")
        archive = os.path.join(self.data, "x.tar.gz")
        exchange._pack(archive, {"../b.txt": os.path.join(self.data, "b.txt")})

        with self.assertRaises(SystemExit):
            exchange._unpack(archive, os.path.join(self.data, "into"))


class FetchTest(Folders):
    def test_the_settings_of_the_reading_come_from_the_manifest(self):
        work = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, work)
        write(os.path.join(work, "games.json"), "[]")
        write(os.path.join(work, "manifest.json"), json.dumps({
            "sentAt": exchange._now().isoformat(), "tournaments": ["AIC 2026"], "games": 0,
            "wiki": "https://athahub.com", "history": None, "day": "2026-12-14"}))
        exchange._pack(os.path.join(work, "b.tar.gz"), {"bundle/games.json": os.path.join(work, "games.json"),
                                                        "bundle/manifest.json": os.path.join(work, "manifest.json")})
        self.bucket.put(exchange.INBOX, os.path.join(work, "b.tar.gz"))
        env_file = os.path.join(work, "env")

        exchange.fetch(self.bucket, env_file)

        with open(env_file, encoding="utf-8") as handle:
            lines = dict(line.rstrip("\n").split("=", 1) for line in handle)
        self.assertEqual(lines["RECORDER_GAMES"], os.path.join(self.data, "bundle", "games.json"))
        self.assertEqual((lines["AOV_WIKI"], lines["AOV_WIKI_DAY"], lines["AOV_WIKI_OFFLINE"]),
                         ("https://athahub.com", "2026-12-14", "1"))
        self.assertNotIn("AOV_WIKI_HISTORY", lines)

    def test_a_run_without_games_sent_stops(self):
        with self.assertRaises(SystemExit):
            exchange.fetch(self.bucket, None)

    def test_the_newest_copy_of_a_reading_wins_whichever_state_holds_it(self):
        work = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, work)
        write(os.path.join(work, "manifest.json"), json.dumps({
            "sentAt": exchange._now().isoformat(), "tournaments": [], "games": 0, "wiki": "w", "day": "d"}))
        exchange._pack(os.path.join(work, "b.tar.gz"), {"bundle/manifest.json": os.path.join(work, "manifest.json")})
        self.bucket.put(exchange.INBOX, os.path.join(work, "b.tar.gz"))

        def state(key, text, moment):
            path = os.path.join(work, key.replace("/", "_") + ".json")
            write(path, text)
            os.utime(path, (moment, moment))
            exchange._pack(os.path.join(work, "s.tar.gz"), {"out/unread/g1.json": path})
            self.bucket.put(key, os.path.join(work, "s.tar.gz"))

        state(exchange.STATE, "merged", 2000)
        state(exchange.ACCOUNT_STATE.format(1), "older", 1000)
        state(exchange.ACCOUNT_STATE.format(3), "newer", 3000)

        exchange.fetch(self.bucket, os.path.join(work, "env"))

        with open(os.path.join(self.data, "out", "unread", "g1.json"), encoding="utf-8") as handle:
            self.assertEqual(handle.read(), "newer")


class SendTest(Folders):
    def setUp(self):
        super().setUp()
        import games
        for p in [mock.patch.object(games, "running", return_value=[]), mock.patch.object(exchange, "warm")]:
            p.start()
            self.addCleanup(p.stop)

    def test_a_sending_that_changes_nothing_puts_nothing(self):
        exchange.send(self.bucket)
        self.bucket.objects.clear()

        exchange.send(self.bucket)

        self.assertEqual(self.bucket.objects, {})

    def test_force_sends_anyway(self):
        exchange.send(self.bucket)
        self.bucket.objects.clear()

        exchange.send(self.bucket, force=True)

        self.assertIn(exchange.INBOX, self.bucket.objects)


class WarmTest(Folders):
    def test_the_catalogue_is_read_afresh_on_the_first_sending_of_a_day_only(self):
        import catalog
        refreshes = []
        with mock.patch.object(catalog, "things", side_effect=lambda *_: refreshes.append(catalog.REFRESH) or []), \
                mock.patch.object(catalog, "_today", return_value="2026-12-14"), \
                mock.patch.object(catalog, "REFRESH", False):
            exchange.warm([])
            exchange.warm([])

        self.assertEqual(refreshes, [True, False])


class StoreTest(Folders):
    def test_only_the_readings_of_games_still_sent_are_kept_for_the_next_run(self):
        self.sent([{"id": "g1", "content": {"sourceUrl": "https://www.youtube.com/watch?v=AAAAAAAAAAA&t=5"}}])
        write(os.path.join(self.data, "out", "unread", "g1.json"), "{}")
        write(os.path.join(self.data, "out", "unread", "old.json"), "{}")
        write(os.path.join(self.data, "cache", "scan", "AAAAAAAAAAA_60_720.json"), "{}")
        write(os.path.join(self.data, "cache", "scan", "BBBBBBBBBBB_60_720.json"), "{}")

        exchange.store(self.bucket)

        self.assertEqual(names_in(self.bucket.objects[exchange.STATE]),
                         {"out/unread/g1.json", "cache/scan/AAAAAAAAAAA_60_720.json"})

    def test_fills_and_the_unnamed_cards_of_sent_games_go_back_to_the_server(self):
        self.sent([{"id": "g1", "content": {}}])
        write(os.path.join(self.data, "out", "patches.jsonl"), "{}\n")
        write(os.path.join(self.data, "out", "summary.json"), "{}")
        write(os.path.join(self.data, "faces", "unread", "g1", "card-1.png"))
        write(os.path.join(self.data, "faces", "unread", "gone", "card-1.png"))

        exchange.store(self.bucket)

        self.assertEqual(names_in(self.bucket.objects[exchange.OUTBOX]),
                         {"out/patches.jsonl", "out/summary.json", "faces/unread/g1/card-1.png"})
        self.assertEqual(names_in(self.bucket.objects[exchange.STATE]), {"faces/unread/g1/card-1.png"})
        self.assertEqual(len([k for k in self.bucket.objects if k.startswith("outbox/")]), 2)

    def test_an_account_keeps_what_it_read_of_its_own_videos(self):
        self.sent([{"id": "g1", "content": {"sourceUrl": "https://www.youtube.com/watch?v=AAAAAAAAAAA"}},
                   {"id": "g2", "content": {"sourceUrl": "https://www.youtube.com/watch?v=BBBBBBBBBBB"}}])
        write(os.path.join(self.data, "out", "unread", "g1.json"), "{}")
        write(os.path.join(self.data, "out", "unread", "g2.json"), "{}")
        write(os.path.join(self.data, "out", "summary-2.json"), "{}")
        write(os.path.join(self.data, "faces", "unread", "g1", "blue-0.png"))

        exchange.store_account(self.bucket, 2, {"AAAAAAAAAAA"})

        self.assertEqual(set(self.bucket.objects), {exchange.ACCOUNT_STATE.format(2)})
        self.assertEqual(names_in(self.bucket.objects[exchange.ACCOUNT_STATE.format(2)]),
                         {"out/unread/g1.json", "out/summary-2.json", "faces/unread/g1/blue-0.png"})

    def test_nothing_goes_back_when_no_fills_were_made(self):
        self.sent([])

        exchange.store(self.bucket)

        self.assertNotIn(exchange.OUTBOX, self.bucket.objects)


class ReceiveTest(Folders):
    def test_the_newest_fills_land_in_the_folder(self):
        self.sent([{"id": "g1", "content": {}}])
        write(os.path.join(self.data, "out", "patches.jsonl"), '{"id": "g1"}\n')
        exchange.store(self.bucket)
        folder = os.path.join(self.data, "received")

        exchange.receive(self.bucket, folder)

        with open(os.path.join(folder, "out", "patches.jsonl"), encoding="utf-8") as handle:
            self.assertEqual(handle.read(), '{"id": "g1"}\n')


if __name__ == "__main__":
    unittest.main()
