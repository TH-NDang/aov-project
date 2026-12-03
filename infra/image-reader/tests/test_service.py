import unittest

from reader import samples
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

    def lines(self, bgr):
        self.calls += 1
        return self.lines_read


class ReaderTest(unittest.TestCase):
    def setUp(self):
        self.icons = MemoryIcons({f"https://img.example/{n}.png": png(samples.icon(n)) for n in range(60)})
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
                        {"image": picture, "things": "all"}):
            with self.subTest(request=str(request)[:80]), self.assertRaises(BadRequest):
                self.reader.read(request)


if __name__ == "__main__":
    unittest.main()
