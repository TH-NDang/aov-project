import unittest

import cv2
import numpy as np

from column_draft import (BanHeads, BanLine, Circle, Frame, Heroes, Line, _label_middle, ban_lines, draft_run,
                          has_ban_labels, read)

HEIGHT = 1080
HEROES = [{"id": f"h{k}", "name": name} for k, name in enumerate(
    ["Keera", "Zip", "Maloch", "Thane", "Ryoma", "Florentino", "Krixi", "Violet", "Mina", "Omen", "Dirak", "Hayate",
     "Richter", "Sinestrea", "Wonder Woman", "Kil'Groth", "Aleister", "TeeMee"])]
ID = {h["name"]: h["id"] for h in HEROES}
PEOPLE = {"BLUE": [{"id": f"b{k}", "name": name, "names": []} for k, name in enumerate(["KA", "Turtle", "LAK"])],
          "RED": [{"id": f"r{k}", "name": name, "names": []} for k, name in enumerate(["Martin", "Sun", "Rina"])]}
# The rows of a column: a hero's name over its player's.
ROW_Y = [270, 430, 590, 830, 990]


class Heads:
    """Stands in for BanHeads: a circle's crop holds the number of the hero drawn in it."""

    def score(self, circle, hero):
        return 1.0 if HEROES[int(circle.crop[0, 0, 0])]["id"] == hero else 0.0

    def name(self, circle, candidates):
        hero = HEROES[int(circle.crop[0, 0, 0])]["id"]
        return (hero, 1.0, 0.0) if hero in candidates else (None, 0.0, 0.0)


def circle(hero, x, y=150):
    return Circle(x, y, 33, np.full((2, 2, 3), HEROES.index(next(h for h in HEROES if h["name"] == hero)), np.uint8),
                  np.zeros((66, 66, 3), np.uint8))


def frame(t, blue=(), red=(), players=None, bans=None, named=True):
    """blue, red: the heroes in each row from the top (None for a row still empty). players: side -> the player of
    each row. bans: side -> [names of the first ban line, names of the second]."""
    players = players or {"BLUE": ["HEV KA", "HEV Turtle", "HEV LAK", "HEV Loke", "HEV Chobits"],
                          "RED": ["B2F Martin", "B2F Sun", "B2F Rina", "B2F Medusaa", "B2F Cyrus"]}
    lines = [Line("BLUE", "BAN PHASE 1", 24, 137, 136, 28), Line("RED", "BAN PHASE 1", 1757, 136, 134, 32)]
    for side, heroes, x in (("BLUE", blue, 200), ("RED", red, 1524)):
        for k, y in enumerate(ROW_Y):
            if k < len(heroes) and heroes[k]:
                lines.append(Line(side, heroes[k], x, y, 100, 31))
            lines.append(Line(side, players[side][k], x, y + 44, 140, 31))
    found = {}
    for side, (first, second) in (bans or {}).items():
        xs = [230, 319] if side == "BLUE" else [1688, 1599]
        found[side] = [BanLine(151, [circle(h, x) for h, x in zip(first, xs)]),
                       BanLine(718, [circle(h, x, 716) for h, x in zip(second, xs)])]
    return Frame(t, lines, found, named)


def turns_of(r):
    name = {h["id"]: h["name"] for h in HEROES}
    return [(t["kind"], t["side"], name.get(t["hero"]), t["atSecond"]) for t in r.turns]


def read_frames(frames, content=None):
    return read(frames, Heroes(None, HEROES), Heads(), content or {"sides": []}, PEOPLE, HEIGHT,
                [h["id"] for h in HEROES])


class PickTest(unittest.TestCase):
    def test_picks_take_their_turns_in_the_order_their_names_first_show(self):
        frames = [frame(10, ["Krixi"]), frame(20, ["Krixi"], ["Omen", "Dirak"]), frame(30, ["Krixi", "Violet"],
                                                                                        ["Omen", "Dirak"])]

        picks = [(side, hero, at) for kind, side, hero, at in turns_of(read_frames(frames)) if kind == "PICK"]

        self.assertEqual(picks[:4], [("BLUE", "Krixi", 10), ("RED", "Omen", 20), ("RED", "Dirak", 20),
                                     ("BLUE", "Violet", 30)])

    def test_a_hero_replaced_in_its_row_was_hovered_and_takes_no_turn(self):
        frames = [frame(10, ["Krixi"], ["Aleister"]), frame(15, ["Krixi"], ["Omen"])]

        r = read_frames(frames)

        red = [hero for kind, side, hero, _ in turns_of(r) if kind == "PICK" and side == "RED" and hero]
        self.assertEqual(red, ["Omen"])
        self.assertEqual(next(at for kind, side, hero, at in turns_of(r) if hero == "Omen"), 15)

    def test_heroes_swapped_after_the_last_pick_keep_their_turns_and_take_their_new_players(self):
        blue = ["Krixi", "Violet", "Mina", "Sinestrea", "Wonder Woman"]
        red = ["Omen", "Dirak", "Hayate", "Richter", "Kil'Groth"]
        swapped = ["Mina", "Violet", "Krixi", "Sinestrea", "Wonder Woman"]
        frames = [frame(10 * (k + 1), blue[:k + 1], red[:k + 1]) for k in range(5)] + [frame(60, swapped, red)]

        r = read_frames(frames)

        first_blue = next(hero for kind, side, hero, _ in turns_of(r) if kind == "PICK" and side == "BLUE")
        cards = {c["text"]: c["hero"] for c in r.cards if c["side"] == "BLUE"}
        self.assertEqual(first_blue, "Krixi")
        self.assertEqual((cards["HEV KA"], cards["HEV LAK"]), (ID["Mina"], ID["Krixi"]))
        self.assertEqual(r.lockedSecond, 50)

    def test_a_card_names_the_player_of_its_row(self):
        r = read_frames([frame(10, ["Krixi"])])

        card = next(c for c in r.cards if c["hero"] == ID["Krixi"])
        self.assertEqual(card["playerId"], "b0")


class BanTest(unittest.TestCase):
    def test_bans_take_their_phase_and_the_order_they_first_showed(self):
        frames = [frame(10, bans={"BLUE": [["Keera"], []], "RED": [[], []]}),
                  frame(20, bans={"BLUE": [["Keera"], []], "RED": [["Ryoma"], []]}),
                  frame(30, bans={"BLUE": [["Keera", "Zip"], []], "RED": [["Ryoma", "TeeMee"], []]}),
                  frame(40, ["Krixi"], bans={"BLUE": [["Keera", "Zip"], ["Thane", "Maloch"]],
                                             "RED": [["Ryoma", "TeeMee"], ["Florentino"]]})]

        bans = [(side, hero, at) for kind, side, hero, at in turns_of(read_frames(frames)) if kind == "BAN"]

        self.assertEqual(bans, [("BLUE", "Keera", 10), ("RED", "Ryoma", 20), ("BLUE", "Zip", 30),
                                ("RED", "TeeMee", 30), ("RED", "Florentino", 40), ("BLUE", "Thane", 40),
                                ("RED", None, None), ("BLUE", "Maloch", 40)])

    def test_a_ban_is_never_one_of_the_game_s_picks(self):
        frames = [frame(10, ["Keera"], bans={"BLUE": [["Keera"], []], "RED": [[], []]})]

        r = read_frames(frames)

        self.assertNotIn(("BAN", "BLUE", "Keera"), [t[:3] for t in turns_of(r)])
        self.assertEqual(len(r.unclear), 1)


class DraftRunTest(unittest.TestCase):
    def test_frames_before_the_first_named_one_join_its_run(self):
        frames = [frame(t, named=False) for t in (10, 15, 20)] + [frame(25), frame(30)]

        self.assertEqual([f.t for f in draft_run(frames, 15)], [10, 15, 20, 25, 30])

    def test_a_run_that_names_nothing_is_not_the_draft(self):
        frames = [frame(10), frame(15)] + [frame(t, named=False) for t in (200, 205)]

        self.assertEqual([f.t for f in draft_run(frames, 15)], [10, 15])


class LabelTest(unittest.TestCase):
    def test_a_circle_read_as_a_sign_before_the_label_is_left_out_of_its_middle(self):
        middle = _label_middle([Line("BLUE", "(3) BAN", 140, 130, 262, 58)])

        self.assertTrue(290 < middle < 402)

    def test_ban_labels_on_both_columns_make_a_draft_like_frame(self):
        self.assertTrue(has_ban_labels(frame(10).lines))
        self.assertFalse(has_ban_labels([ln for ln in frame(10).lines if ln.side == "BLUE"]))


def head(seed):
    """A head picture: smooth noise, different for each seed."""
    noise = np.random.default_rng(seed).integers(0, 255, (12, 12, 3), dtype=np.uint8)
    return cv2.resize(noise, (120, 120), interpolation=cv2.INTER_CUBIC)


def drawn(picture, cx, cy, r, zoom, canvas):
    """The middle of the picture drawn in a ringed circle, a little enlarged, the way broadcasts draw bans."""
    side = round(2 * r * zoom)
    big = cv2.resize(picture, (side, side))
    o = (side - 2 * r) // 2
    part = big[o:o + 2 * r, o:o + 2 * r]
    mask = np.zeros((2 * r, 2 * r), np.uint8)
    cv2.circle(mask, (r, r), r, 255, -1)
    area = canvas[cy - r:cy + r, cx - r:cx + r]
    area[mask > 0] = part[mask > 0]
    cv2.circle(canvas, (cx, cy), r, (200, 200, 200), 3)


class CircleTest(unittest.TestCase):
    def setUp(self):
        self.heads = {f"h{k}": [(head(k), None)] for k in range(6)}
        self.canvas = np.full((HEIGHT, 1920, 3), 30, np.uint8)

    def test_the_circles_beside_a_label_are_found_the_nearest_first(self):
        drawn(head(1), 229, 150, 33, 1.15, self.canvas)
        drawn(head(2), 319, 150, 33, 1.15, self.canvas)

        found = ban_lines(self.canvas, [Line("BLUE", "BAN PHASE 1", 24, 137, 136, 28)])

        self.assertEqual([(abs(c.x - 229) <= 2, abs(c.x - 319) <= 2) for c in found["BLUE"][0].circles],
                         [(True, False), (False, True)])

    def test_the_circles_may_sit_towards_the_edge(self):
        drawn(head(1), 241, 153, 32, 1.5, self.canvas)
        drawn(head(2), 158, 153, 33, 1.5, self.canvas)

        found = ban_lines(self.canvas, [Line("BLUE", "BAN", 305, 130, 70, 50)])

        self.assertEqual(len(found["BLUE"][0].circles), 2)
        self.assertLess(abs(found["BLUE"][0].circles[0].x - 241), 3)

    def test_a_head_drawn_enlarged_in_a_circle_is_named(self):
        drawn(head(3), 229, 150, 33, 1.15, self.canvas)
        found = ban_lines(self.canvas, [Line("BLUE", "BAN PHASE 1", 24, 137, 136, 28)])

        hero, score, rival = BanHeads(self.heads).name(found["BLUE"][0].circles[0], list(self.heads))

        self.assertEqual(hero, "h3")

    def test_a_head_like_no_hero_is_not_named(self):
        drawn(head(99), 229, 150, 33, 1.15, self.canvas)
        found = ban_lines(self.canvas, [Line("BLUE", "BAN PHASE 1", 24, 137, 136, 28)])

        hero, _, _ = BanHeads(self.heads).name(found["BLUE"][0].circles[0], list(self.heads))

        self.assertIsNone(hero)


if __name__ == "__main__":
    unittest.main()
