import unittest

from fights import LEAD, TAIL, events, fights_of


def kill(side, at, added=1, blur=0):
    return ("KILL", side, added, at - blur / 2, at + blur / 2)


class FightsTest(unittest.TestCase):
    def test_kills_close_together_are_one_fight(self):
        found = fights_of([kill("BLUE", 300), kill("RED", 310), kill("BLUE", 325)])

        self.assertEqual([(f["fromSeconds"], f["toSeconds"], f["blueKills"], f["redKills"]) for f in found],
                         [(300 - LEAD, 325 + TAIL, 2, 1)])

    def test_a_lone_kill_is_no_fight_but_counts_in_the_score(self):
        found = fights_of([kill("RED", 100), kill("BLUE", 400), kill("BLUE", 405)])

        self.assertEqual([(f["blueScore"], f["redScore"]) for f in found], [(2, 1)])

    def test_frames_far_apart_compare_the_middle_of_what_they_bound(self):
        apart = fights_of([kill("BLUE", 300, blur=15), kill("BLUE", 330, blur=15)])
        together = fights_of([kill("BLUE", 300, blur=15), kill("BLUE", 315, blur=15)])

        self.assertEqual((len(apart), len(together)), (0, 1))
        self.assertLess(together[0]["fromSeconds"], 300 - LEAD)

    def test_a_kill_known_only_to_a_minute_places_no_fight(self):
        found = fights_of([kill("BLUE", 300, added=3, blur=60), kill("RED", 600), kill("RED", 605)])

        self.assertEqual([(f["id"], f["blueScore"], f["redScore"]) for f in found], [("auto-1", 3, 2)])

    def test_a_fight_never_starts_before_the_last_one_ended(self):
        found = fights_of([kill("BLUE", 300, added=2), kill("RED", 325, added=2, blur=1)])

        self.assertGreaterEqual(found[1]["fromSeconds"], found[0]["toSeconds"])

    def test_a_dragon_taken_right_after_places_the_fight_at_its_pit(self):
        found = fights_of([kill("RED", 500), kill("BLUE", 505), ("DRAGON", "BLUE", 1, 520, 520)])

        self.assertEqual((found[0]["place"], found[0]["favoured"]), ("hang-rong", "BLUE"))

    def test_a_boss_taken_right_after_an_even_fight_tells_who_came_out_ahead(self):
        found = fights_of([kill("RED", 1000), kill("BLUE", 1005), ("BOSS", "RED", 1, 1015, 1030)])

        self.assertEqual((found[0]["favoured"], found[0]["place"]), ("RED", None))

    def test_the_small_map_knows_the_place_better_than_a_dragon_taken_later(self):
        asked = []

        def where(first, last):
            asked.append((first, last))
            return "duong-giua"

        found = fights_of([kill("RED", 500, blur=10), kill("BLUE", 505, blur=10), ("DRAGON", "BLUE", 1, 520, 520)],
                          where)

        self.assertEqual((found[0]["place"], asked), ("duong-giua", [(495, 510)]))


class EventsTest(unittest.TestCase):
    def test_running_totals_become_added_kills(self):
        reading = {"objectiveEvents": [{"kind": "kills", "side": "BLUE", "value": 1, "game": 100},
                                       {"kind": "kills", "side": "BLUE", "value": 3, "game": 110,
                                        "gameNotBefore": 104}]}

        self.assertEqual(events(reading), [("KILL", "BLUE", 1, 100, 100), ("KILL", "BLUE", 2, 104, 110)])


if __name__ == "__main__":
    unittest.main()
