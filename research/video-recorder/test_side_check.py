import unittest

from side_check import verdict

TEAMS = {"BLUE": "a", "RED": "b"}
TEAM_OF = {"p1": {"a"}, "p2": {"a"}, "p3": {"a"}, "q1": {"b"}, "q2": {"b"}, "both": {"a", "b"}}


def cards(blue, red):
    return [{"side": "BLUE", "playerId": p} for p in blue] + [{"side": "RED", "playerId": p} for p in red]


class VerdictTest(unittest.TestCase):
    def test_names_on_their_own_team_side_are_not_swapped(self):
        v = verdict(cards(["p1", "p2"], ["q1", "q2"]), TEAMS, TEAM_OF)

        self.assertEqual((v["own"], v["other"], v["swapped"]), (4, 0, False))

    def test_names_mostly_on_the_other_team_side_are_swapped(self):
        v = verdict(cards(["q1", "q2"], ["p1", "p2", "p3"]), TEAMS, TEAM_OF)

        self.assertEqual((v["own"], v["other"], v["swapped"]), (0, 5, True))

    def test_a_player_of_both_teams_counts_for_neither(self):
        v = verdict(cards(["both"], ["p1", "p2"]), TEAMS, TEAM_OF)

        self.assertEqual((v["own"], v["other"], v["unknown"], v["swapped"]), (0, 2, 1, False))

    def test_cards_without_a_name_are_left_out(self):
        v = verdict([{"side": "BLUE"}, {"side": "RED", "playerId": None}], TEAMS, TEAM_OF)

        self.assertEqual((v["own"], v["other"], v["unknown"]), (0, 0, 0))


if __name__ == "__main__":
    unittest.main()
