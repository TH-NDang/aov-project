import unittest

import numpy as np

from reader import samples
from reader.icons import GREY, portrait_cuts
from reader.matcher import Matcher, Template, TemplateSet, greyed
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

    def test_finds_a_hero_drawn_in_grey_and_tells_it_grey(self):
        heroes = [t for t in self.templates if t.kind == "hero"]
        picture = samples.screen(800, 450, 8)
        samples.paste(picture, greyed(heroes[0].picture), 120, 140, 44, round_cut=False)
        samples.paste(picture, heroes[1].picture, 420, 140, 44, round_cut=True)
        found = {f.id: f for f in self.matcher.read(picture)}
        self.assertTrue(found[heroes[0].id].grey)
        self.assertGreaterEqual(overlap(found[heroes[0].id].box, (120, 140, 44, 44)), 0.6)
        self.assertFalse(found[heroes[1].id].grey)

    def test_reads_no_grey_hero_in_a_colourful_icon(self):
        picture, placed = drawn_screen(self.templates, 9, count=12)
        self.assertEqual([f.id for f in self.matcher.read(picture) if f.grey], [])

    def test_refuses_an_empty_template_list(self):
        with self.assertRaises(ValueError):
            TemplateSet([])


class GreyTest(unittest.TestCase):
    """Heroes shown grey and crossed out, as a broadcast shows its bans, found by cuts of their portraits."""

    @classmethod
    def setUpClass(cls):
        cls.colour = drawn_templates()
        cls.portraits = {f"hero-p{n}": samples.portrait(800 + n) for n in range(8)}
        cuts = [Template("hero", id_, cut, coarse=coarse, shape=GREY, frame=frame)
                for id_, portrait in cls.portraits.items() for cut, coarse, frame in portrait_cuts(portrait)]
        cls.matcher = Matcher(TemplateSet(cls.colour + cuts, threads=2))

    def test_finds_a_banned_hero_by_a_cut_of_its_portrait(self):
        # The second cut is none of the cuts looked for: the nearest ones must do.
        bans = [("hero-p7", (0.62, 0.19, 0.10), (1000, 500, 84)), ("hero-p3", (0.64, 0.20, 0.10), (500, 300, 72))]
        picture = samples.screen(1280, 720, 10)
        for id_, cut, (x, y, side) in bans:
            samples.paste(picture, samples.ban(self.portraits[id_], *cut, side), x, y, side, round_cut=False)
        found = self.matcher.read(picture)
        for id_, _, (x, y, side) in bans:
            here = [(f.id, f.grey) for f in found if centre_inside(f.box, (x, y, side, side))]
            self.assertEqual(here, [(id_, True)], f"{id_} at {(x, y)}")

    def test_still_finds_colour_icons_beside_grey_templates(self):
        picture, placed = drawn_screen(self.colour, 1)
        found = self.matcher.read(picture)
        for id_, box in placed:
            self.assertTrue([f for f in found if f.id == id_ and not f.grey and overlap(f.box, box) >= 0.6],
                            f"{id_} at {box}")


def centre_inside(box, around) -> bool:
    x, y = box[0] + box[2] / 2, box[1] + box[3] / 2
    return around[0] <= x <= around[0] + around[2] and around[1] <= y <= around[1] + around[3]


if __name__ == "__main__":
    unittest.main()
