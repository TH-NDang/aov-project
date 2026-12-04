import unittest

import cv2
import numpy as np

from reader import samples
from reader.lanes import draw
from reader.matcher import greyed
from reader.service import BadRequest, Reader
from reader.store import IconStore
from reader.text import TextLine
from tests.fixtures import MemoryIcons, base64_png, png

KINDS = ("item", "hero", "spell", "enchantment")


def things(count: int = 60) -> list[dict]:
    return [{"kind": KINDS[n % 4], "id": f"id-{n}", "name": f"Thing {n}", "icons": [f"https://img.example/{n}.png"]}
            for n in range(count)]


class FixedText:
    """Reads the same lines from any picture, in place of the OCR models."""

    def __init__(self, lines: list[TextLine]):
        self.lines_read = lines
        self.calls = 0
        self.turned = None

    def lines(self, bgr, turned=False):
        self.calls += 1
        self.turned = turned
        return self.lines_read


class ReaderTest(unittest.TestCase):
    def setUp(self):
        icons = {f"https://img.example/{n}.png": png(samples.icon(n)) for n in range(60)}
        portraits = {f"https://img.example/p{n}.png": png(samples.portrait(900 + n)) for n in range(4)}
        self.icons = MemoryIcons({**icons, **portraits})
        self.text = FixedText([TextLine("Hủy Diệt x10", (10, 20, 120, 18), 0.97)])
        self.reader = Reader(IconStore(fetch=self.icons), self.text, threads=2)
        self.picture = samples.screen(960, 540, 3)
        samples.paste(self.picture, samples.icon(4), 100, 100, 40, round_cut=False)
        samples.paste(self.picture, samples.icon(9), 500, 300, 48, round_cut=True)

    def test_answers_the_things_found_by_their_icons(self):
        answer = self.reader.read({"image": base64_png(self.picture), "things": things()})
        found = {(f["kind"], f["id"]) for f in answer["found"]}
        self.assertIn(("item", "id-4"), found)
        self.assertIn(("hero", "id-9"), found)
        self.assertEqual((answer["width"], answer["height"]), (960, 540))
        self.assertEqual(answer["missingIcons"], 0)

    def test_reads_arcana_names_only_when_text_is_asked_for(self):
        request = {"image": base64_png(self.picture),
                   "things": things() + [{"kind": "arcana", "id": "huy-diet", "name": "Hủy Diệt"}]}
        self.assertNotIn("arcana", [f["kind"] for f in self.reader.read(request)["found"]])
        self.assertEqual(self.text.calls, 0)
        arcana = [f for f in self.reader.read({**request, "text": True})["found"] if f["kind"] == "arcana"]
        self.assertEqual([(f["id"], f["count"], f["by"], f["box"]) for f in arcana],
                         [("huy-diet", 10, "text", [10.0, 20.0, 120.0, 18.0])])

    def test_finds_a_banned_hero_by_the_portrait_it_was_cut_from(self):
        portraits = [{"kind": "hero", "id": f"hero-p{n}", "icons": [], "portrait": f"https://img.example/p{n}.png"}
                     for n in range(4)]
        samples.paste(self.picture, samples.ban(samples.portrait(902), 0.7, 0.15, 0.08, 72), 700, 60, 72,
                      round_cut=False)
        answer = self.reader.read({"image": base64_png(self.picture), "things": things() + portraits})
        found = {(f["kind"], f["id"]) for f in answer["found"]}
        self.assertIn(("hero", "hero-p2"), found)
        self.assertIn(("item", "id-4"), found)
        self.assertEqual(answer["missingIcons"], 0)

    def test_counts_a_portrait_that_could_not_be_read(self):
        gone = {"kind": "hero", "id": "gone", "icons": [], "portrait": "https://img.example/gone.png"}
        self.assertEqual(self.reader.read({"image": base64_png(self.picture), "things": things() + [gone]})
                         ["missingIcons"], 1)

    def test_tells_a_hero_drawn_in_grey(self):
        hero = samples.icon(5)
        samples.paste(self.picture, greyed(hero), 300, 120, 44, round_cut=True)
        found = {(f["kind"], f["id"]): f for f in self.reader.read({"image": base64_png(self.picture),
                                                                     "things": things()})["found"]}
        self.assertTrue(found[("hero", "id-5")].get("grey"))
        self.assertNotIn("grey", found[("hero", "id-9")])

    def test_finds_teams_by_logo_and_name_and_players_with_their_lanes(self):
        logo = samples.logo(3)
        self.icons.icons["https://img.example/logo.png"] = png(logo)
        plate = self.picture[30:90, 640:740]
        plate[:] = (40, 30, 160)
        alpha = cv2.resize(logo, (90, 60), interpolation=cv2.INTER_AREA)[:, :, 3:] / 255
        plate[:, 5:95] = (255 * alpha + plate[:, 5:95] * (1 - alpha)).astype(np.uint8)
        samples.lane_card(self.picture, draw("MID", 96), 100, 380, 28)
        samples.lane_card(self.picture, draw("SUPPORT", 96), 260, 380, 28)
        self.text.lines_read = [TextLine("SAIGON PHANTOM", (620, 100, 200, 20), 0.95),
                                TextLine("LITTLEBOYZ", (100, 420, 90, 16), 0.96),
                                TextLine("NUNU", (260, 420, 50, 16), 0.96)]
        request = {"image": base64_png(self.picture), "text": True, "things": things() + [
            {"kind": "team", "id": "t1", "name": "Saigon Phantom", "names": ["SGP"],
             "icons": ["https://img.example/logo.png"]},
            {"kind": "player", "id": "p1", "name": "Littleboyz", "names": ["LTB"]},
            {"kind": "player", "id": "p2", "name": "Nunu"},
            {"kind": "player", "id": "p3", "name": "Fish"}]}
        found = self.reader.read(request)["found"]
        self.assertEqual(sorted(f["by"] for f in found if f["kind"] == "team"), ["icon", "text"])
        lanes = {f["id"]: f.get("lane") for f in found if f["kind"] == "player"}
        self.assertEqual(lanes, {"p1": "MID", "p2": "SUPPORT"})
        self.assertTrue(self.text.turned)

    def test_tells_a_name_read_twice_in_one_place_once(self):
        self.text.lines_read = [TextLine("NUNU", (260, 420, 50, 16), 0.96), TextLine("NUNU ", (259, 421, 52, 15), 0.9)]
        request = {"image": base64_png(self.picture), "text": True,
                   "things": [{"kind": "player", "id": "p2", "name": "Nunu"}]}
        found = self.reader.read(request)["found"]
        self.assertEqual([(f["id"], f["box"]) for f in found], [("p2", [260.0, 420.0, 50.0, 16.0])])

    def test_counts_icons_that_could_not_be_read_and_reads_the_rest(self):
        request = {"image": base64_png(self.picture),
                   "things": things() + [{"kind": "item", "id": "gone", "icons": ["https://img.example/gone.png"]}]}
        answer = self.reader.read(request)
        self.assertEqual(answer["missingIcons"], 1)
        self.assertIn("id-4", [f["id"] for f in answer["found"]])

    def test_builds_the_templates_of_one_catalogue_once(self):
        request = {"image": base64_png(self.picture), "things": things()}
        self.reader.read(request)
        reads = len(self.icons.reads)
        self.reader.read(request)
        self.assertEqual(len(self.icons.reads), reads)

    def test_refuses_what_it_cannot_read(self):
        picture = base64_png(self.picture)
        for request in ({"image": "not base64!", "things": []},
                        {"image": "aGVsbG8=", "things": []},
                        {"image": base64_png(samples.screen(20, 20, 1)), "things": []},
                        {"image": picture, "things": [{"kind": "skin", "id": "x"}]},
                        {"image": picture, "things": [{"kind": "item", "id": ""}]},
                        {"image": picture, "things": [{"kind": "item", "id": "x", "icons": "one"}]},
                        {"image": picture, "things": [{"kind": "item", "id": "x", "portrait": "https://img/p.png"}]},
                        {"image": picture, "things": [{"kind": "hero", "id": "x", "portrait": ["https://img/p.png"]}]},
                        {"image": picture, "things": [{"kind": "player", "id": "x", "names": "Fish"}]},
                        {"image": picture, "things": "all"}):
            with self.subTest(request=str(request)[:80]), self.assertRaises(BadRequest):
                self.reader.read(request)


if __name__ == "__main__":
    unittest.main()
