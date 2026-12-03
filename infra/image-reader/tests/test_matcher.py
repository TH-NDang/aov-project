import unittest

import numpy as np

from reader import samples
from reader.matcher import Matcher, Template, TemplateSet
from tests.fixtures import drawn_screen, drawn_templates, overlap


class MatcherTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.templates = drawn_templates()
        cls.matcher = Matcher(TemplateSet(cls.templates, threads=2))

    def test_finds_every_drawn_icon_at_its_place_and_size(self):
        for seed in (1, 2):
            picture, placed = drawn_screen(self.templates, seed)
            found = self.matcher.read(picture)
            for id_, box in placed:
                hits = [f for f in found if f.id == id_ and overlap(f.box, box) >= 0.6]
                self.assertTrue(hits, f"{id_} at {box} not found on screen {seed}")

    def test_finds_nothing_sure_on_a_screen_without_icons(self):
        found = self.matcher.read(samples.screen(1280, 720, 7))
        self.assertEqual([f.id for f in found if f.sure], [])

    def test_answers_the_boxes_of_a_picture_read_smaller_in_its_own_pixels(self):
        picture, placed = drawn_screen(self.templates, 3, count=8, width=2560, height=1440, sides=(52, 180))
        found = self.matcher.read(picture)
        for id_, box in placed:
            self.assertTrue([f for f in found if f.id == id_ and overlap(f.box, box) >= 0.6], f"{id_} at {box}")

    def test_tells_one_drawing_in_two_colours_apart(self):
        drawing = samples.icon(500)
        templates = self.templates + [Template("item", "gold", drawing), Template("item", "blue",
                                                                                 samples.recolour(drawing))]
        picture = samples.screen(800, 450, 4)
        samples.paste(picture, drawing, 100, 100, 50, round_cut=False)
        samples.paste(picture, samples.recolour(drawing), 400, 200, 50, round_cut=False)
        found = Matcher(TemplateSet(templates, threads=2)).read(picture)
        by_place = {round(f.box[0] / 100): f.id for f in found}
        self.assertEqual(by_place.get(1), "gold")
        self.assertEqual(by_place.get(4), "blue")

    def test_names_a_skin_as_its_hero(self):
        head = samples.icon(600)
        skin = head.copy()
        skin[8:24, 36:58, :3] = (40, 220, 250)
        templates = self.templates + [Template("hero", "valhein", head), Template("hero", "valhein", skin, coarse=False)]
        picture = samples.screen(800, 450, 5)
        samples.paste(picture, skin, 300, 150, 60, round_cut=True)
        found = Matcher(TemplateSet(templates, threads=2)).read(picture)
        self.assertIn("valhein", [f.id for f in found if overlap(f.box, (300, 150, 60, 60)) >= 0.6])

    def test_lists_look_alike_things_as_alternatives(self):
        drawing = samples.icon(700)
        templates = self.templates + [Template("spell", "flicker", drawing), Template("spell", "flicker-2", drawing)]
        picture = samples.screen(800, 450, 6)
        samples.paste(picture, drawing, 200, 200, 48, round_cut=True)
        found = [f for f in Matcher(TemplateSet(templates, threads=2)).read(picture) if f.id.startswith("flicker")]
        self.assertEqual(len(found), 1)
        other = "flicker-2" if found[0].id == "flicker" else "flicker"
        self.assertIn(("spell", other), found[0].alternatives)

    def test_refuses_an_empty_template_list(self):
        with self.assertRaises(ValueError):
            TemplateSet([])


if __name__ == "__main__":
    unittest.main()
