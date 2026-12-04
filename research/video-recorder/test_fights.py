import unittest

from fights import events, fights_of


def kill(side, at, added=1):
    return ("KILL", side, added, at, at)


class FightsTest(unittest.TestCase):
    def test_kills_close_together_are_one_fight(self):
        found = fights_of([kill("BLUE", 300), kill("RED", 310), kill("BLUE", 325)])

        self.assertEqual([(f["fromSeconds"], f["toSeconds"], f["blueKills"], f["redKills"]) for f in found],
                         [(300, 325, 2, 1)])

    def test_a_lone_kill_is_no_fight_but_counts_in_the_score(self):
        found = fights_of([kill("RED", 100), kill("BLUE", 400), kill("BLUE", 405)])

        self.assertEqual([(f["blueScore"], f["redScore"]) for f in found], [(2, 1)])

    def test_a_dragon_taken_right_after_places_the_fight_at_its_pit(self):
        found = fights_of([kill("RED", 500), kill("BLUE", 505), ("DRAGON", "BLUE", 1, 520, 520)])

        self.assertEqual((found[0]["place"], found[0]["favoured"]), ("hang-rong", "BLUE"))


class EventsTest(unittest.TestCase):
    def test_running_totals_become_added_kills(self):
        reading = {"objectiveEvents": [{"kind": "kills", "side": "BLUE", "value": 1, "game": 100},
                                       {"kind": "kills", "side": "BLUE", "value": 3, "game": 110,
                                        "gameNotBefore": 104}]}

        self.assertEqual(events(reading), [("KILL", "BLUE", 1, 100, 100), ("KILL", "BLUE", 2, 104, 110)])


if __name__ == "__main__":
    unittest.main()
