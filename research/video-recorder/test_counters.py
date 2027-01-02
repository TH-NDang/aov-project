import unittest

from counters import ROWS, share_read, shown_at, sure_towers, taken, timeline


def frames(kind, *numbers, step=15, start=0):
    """Frames `step` seconds apart whose counter of `kind` reads (blue, red)."""
    seconds = [start + step * i for i in range(len(numbers))]
    return seconds, [{kind: ({blue: 0.0}, {red: 0.0})} for blue, red in numbers]


class RowTest(unittest.TestCase):
    def test_the_counters_move_when_the_bosses_come(self):
        early, late = (shown_at(ROWS["kill"][0], second) for second in (899, 900))

        self.assertNotIn("BOSS", early)
        self.assertIn("BOSS", late)
        self.assertNotEqual(early["SLAYER"], late["SLAYER"])


class TakenTest(unittest.TestCase):
    def test_a_slayer_counted_before_fourteen_minutes_is_a_slayer(self):
        seconds, rows = frames("SLAYER", (0, 0), (0, 1), (1, 1), start=780)

        self.assertEqual(taken(seconds, rows), [("SLAYER", "RED", 1, 780, 795), ("SLAYER", "BLUE", 1, 795, 810)])

    def test_a_slayer_counted_from_fifteen_minutes_on_is_a_boss(self):
        seconds, rows = frames("SLAYER", (1, 2), (1, 2), (1, 3), start=900)

        self.assertEqual(taken(seconds, rows)[-1], ("BOSS", "RED", 1, 915, 930))

    def test_a_slayer_first_seen_after_a_long_gap_was_taken_before_the_bosses(self):
        seconds = [600, 910]
        rows = [{"SLAYER": ({0: 0.0}, {n: 0.0})} for n in (1, 2)]

        self.assertEqual(taken(seconds, rows)[-1], ("SLAYER", "RED", 1, 600, 910))

    def test_a_boss_counter_starts_when_the_bosses_come(self):
        seconds, rows = frames("BOSS", (1, 0), (1, 0), start=945)

        self.assertEqual(taken(seconds, rows), [("BOSS", "BLUE", 1, 900, 945)])

    def test_no_dragon_is_taken_once_the_bosses_come(self):
        seconds, rows = frames("DRAGON", (0, 1), (0, 1), (0, 2), (0, 2), start=900)

        self.assertEqual([event[2:] for event in taken(seconds, rows)], [(1, 0, 900)])


    def test_towers_that_fell_after_the_last_frame_are_known_from_the_screen_after_the_game(self):
        seconds, rows = frames("TOWER", (5, 1), (6, 1), start=600)

        self.assertEqual(taken(seconds, rows, {"BLUE": 8, "RED": 1}, 629)[-1], ("TOWER", "BLUE", 2, 615, 629))
        self.assertEqual(taken(seconds, rows, {"BLUE": None, "RED": None}, 629), taken(seconds, rows))


class SureTowersTest(unittest.TestCase):
    def test_the_winners_last_tower_may_be_the_base(self):
        self.assertEqual([sure_towers(n, lost=False) for n in (3, 4, 8, 10, 11, None)], [3, 3, 7, 9, None, None])

    def test_the_loser_never_took_a_base(self):
        self.assertEqual([sure_towers(n, lost=True) for n in (0, 7, 9, 10)], [0, 7, 9, None])


class ShareReadTest(unittest.TestCase):
    def test_a_counter_hardly_shown_says_nothing(self):
        rows = [{"TOWER": ({1: 0.0}, {2: 0.0})}] * 3 + [{"TOWER": ({}, {2: 0.0}), "BOSS": ({}, {})}] * 2

        self.assertEqual(share_read(rows), {"TOWER": 0.6})


class TimelineTest(unittest.TestCase):
    def test_each_thing_taken_is_an_event_of_its_own(self):
        events = timeline([("TOWER", "BLUE", 2, 600, 615), ("BOSS", "RED", 1, 1000, 1016)], 1400)

        self.assertEqual({e["kind"] for e in events}, {"OBJECTIVE"})
        self.assertEqual([(e["id"], e["atSeconds"], e["side"], e["objective"]) for e in events],
                         [("auto-o1", 608, "BLUE", "TURRET"), ("auto-o2", 608, "BLUE", "TURRET"),
                          ("auto-o3", 1008, "RED", "BOSS")])

    def test_what_was_taken_while_no_frame_was_read_is_put_where_it_was_first_seen(self):
        self.assertEqual(timeline([("DRAGON", "RED", 1, 300, 420)], 1400)[0]["atSeconds"], 420)


if __name__ == "__main__":
    unittest.main()
