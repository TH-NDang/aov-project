import unittest

import cv2
import numpy as np

from small_map import RADII, RIVER, find_map, heroes, meeting, place, usual

COLOURS = {"BLUE": (225, 150, 30), "RED": (25, 25, 200), "CAMERA": (40, 210, 110)}


def corner(x, y, side, portraits=()):
    """The top left corner of a frame with a small map at this place and the portraits given in percent of it."""
    picture = np.full((440, 400, 3), (40, 90, 50), np.uint8)
    picture[y:y + side, x:x + side] = (72, 60, 50)
    for half in RIVER:
        cv2.fillPoly(picture, [np.round(np.array(half) * side / 100 + (x, y)).astype(np.int32)], (128, 112, 30))
    for team, px, py in portraits:
        at = (round(x + px * side / 100), round(y + py * side / 100))
        cv2.circle(picture, at, round(RADII[1] * side), (150, 190, 220), -1)
        cv2.circle(picture, at, round(RADII[1] * side), COLOURS[team], 3, cv2.LINE_AA)
    return picture


class SmallMapTest(unittest.TestCase):
    def test_finds_the_map_by_its_river_at_any_size(self):
        for square in ((70, 98, 276), (4, 82, 312), (70, 0, 280)):
            found = find_map([corner(*square)])
            self.assertTrue(all(abs(a - b) <= 4 for a, b in zip(found, square)), (square, found))

    def test_no_map_on_a_plain_picture(self):
        self.assertIsNone(find_map([np.full((440, 400, 3), (40, 90, 50), np.uint8)]))

    def test_finds_portraits_by_the_colour_of_their_rings(self):
        drawn = [("BLUE", 30, 60), ("BLUE", 36, 62), ("RED", 45, 55), ("CAMERA", 80, 20)]

        found = heroes(corner(70, 98, 276, drawn), (70, 98, 276))

        self.assertEqual(sorted(h[0] for h in found), ["BLUE", "BLUE", "CAMERA", "RED"])
        for team, x, y in drawn:
            self.assertTrue(any(h[0] == team and abs(h[1] - x) < 2 and abs(h[2] - y) < 2 for h in found), (team, x, y))

    def test_an_arc_of_a_ring_is_a_portrait_only_beside_the_usual_map(self):
        square = (70, 98, 276)
        picture = corner(*square, [("RED", 46, 42)])
        centre = (70 + round(0.46 * 276), 98 + round(0.42 * 276))
        cv2.ellipse(picture, centre, (17, 17), 0, 40, 340, (150, 190, 220), 4)  # others cover the rest of the ring

        alone = heroes(picture, square)
        compared = heroes(picture, square, usual([corner(*square)] * 12))

        self.assertEqual(([h[0] for h in alone], [h[0] for h in compared]), ([], ["RED"]))

    def test_a_red_plate_along_the_edge_is_no_portrait(self):
        picture = corner(70, 98, 276)
        picture[80:98, 70:400] = COLOURS["RED"]
        picture[98:200, 346:360] = COLOURS["RED"]

        self.assertEqual(heroes(picture, (70, 98, 276)), [])

    def test_a_portrait_hanging_over_the_edge_is_found(self):
        found = heroes(corner(70, 98, 276, [("RED", 3, 40)]), (70, 98, 276))

        self.assertEqual([(h[0], round(h[1] / 3), round(h[2] / 10)) for h in found], [("RED", 1, 4)])

    def test_too_few_frames_tell_no_usual_map(self):
        self.assertIsNone(usual([corner(70, 98, 276)] * 3))


class PlaceTest(unittest.TestCase):
    def test_places_follow_the_game_map(self):
        points = {"hang-rong": (67, 72), "hang-caesar": (33, 28), "duong-giua": (50, 50), "song": (40, 42),
                  "rung-xanh-rong": (50, 85), "rung-xanh-caesar": (15, 50), "rung-do-rong": (85, 50),
                  "rung-do-caesar": (50, 15), "nha-xanh": (8, 92), "nha-do": (93, 8), "duong-rong": (96, 80),
                  "duong-caesar": (3, 50)}

        self.assertEqual({code: place(*at) for code, at in points.items()}, {code: code for code in points})


class MeetingTest(unittest.TestCase):
    def test_the_fight_is_where_both_teams_stand_together(self):
        seen = [("BLUE", 20, 80, 1), ("BLUE", 22, 82, 1), ("BLUE", 24, 79, 1), ("BLUE", 60, 40, 1), ("RED", 64, 42, 1),
                ("RED", 62, 36, 1)]

        x, y, blue, red, _ = meeting(seen)

        self.assertEqual((round(x), round(y), blue, red), (62, 39, 1, 2))

    def test_a_team_back_in_its_own_base_is_no_fight(self):
        base = [("RED", 93, 6, 1), ("RED", 90, 8, 1), ("RED", 95, 10, 1), ("CAMERA", 91, 5, 1)]

        self.assertIsNone(meeting(base))
        self.assertIsNotNone(meeting([("BLUE", *h[1:]) for h in base[:3]]))

    def test_the_followed_hero_stands_in_for_the_team_that_lacks_one(self):
        self.assertEqual(meeting([("CAMERA", 50, 50, 1), ("RED", 55, 52, 1)])[2:4], (1, 1))

    def test_heroes_far_apart_meet_nowhere(self):
        self.assertIsNone(meeting([("BLUE", 10, 90, 1), ("RED", 90, 10, 1)]))


if __name__ == "__main__":
    unittest.main()
