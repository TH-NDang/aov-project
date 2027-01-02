import os
import tempfile
import unittest
from types import SimpleNamespace
from unittest import mock

import ytsource

LINE = "{}\tTRUE\t/\tTRUE\t1900000000\t{}\tx\n"
SIGNED_IN = "".join(LINE.format(".youtube.com", name) for name in ("LOGIN_INFO", "SAPISID"))
GUEST = LINE.format(".youtube.com", "VISITOR_INFO1_LIVE")


class CookieTest(unittest.TestCase):
    """What becomes of the cookie file when YouTube answers."""

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.cookie = os.path.join(folder.name, "cookie.txt")
        self.write(self.cookie, SIGNED_IN)
        for patch in (mock.patch.object(ytsource, "CACHE", os.path.join(folder.name, "info")),
                      mock.patch.object(ytsource, "COOKIES", [self.cookie])):
            patch.start()
            self.addCleanup(patch.stop)

    def write(self, path, text):
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(text)

    def ask(self, jar_after):
        def run(args, **_):
            self.write(args[args.index("--cookies") + 1], jar_after)
            return SimpleNamespace(returncode=0, stdout='{"id": "v"}', stderr="")

        with mock.patch.object(ytsource.subprocess, "run", run):
            return ytsource.info("v")

    def test_a_signed_in_answer_is_used(self):
        self.assertEqual({"id": "v"}, self.ask(SIGNED_IN))

    def test_a_signed_out_cookie_is_a_refusal(self):
        with self.assertRaisesRegex(ytsource.Refused, "signed out"):
            self.ask(GUEST)

    def test_a_signed_out_jar_never_replaces_the_cookie_file(self):
        with self.assertRaises(ytsource.Refused):
            self.ask(GUEST)

        with open(self.cookie, encoding="utf-8") as handle:
            self.assertEqual(SIGNED_IN, handle.read())


if __name__ == "__main__":
    unittest.main()
