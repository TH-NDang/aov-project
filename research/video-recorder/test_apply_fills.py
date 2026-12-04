import unittest

from apply_fills import merged


def game(**content):
    base = {"sides": [{"side": "BLUE", "participants": [{"hero": {"id": "h1"}}, {"hero": {"id": "h2"},
                                                                               "playerId": "p2"}]},
                      {"side": "RED", "participants": [{"hero": {"id": "h3"}}]}]}
    base.update(content)
    return base


FIGHT = {"id": "auto-1", "fromSeconds": 300, "toSeconds": 320}


class MergedTest(unittest.TestCase):
    def test_empty_fields_are_filled(self):
        fills = {"start": {"sourceTimestampSeconds": 1200, "pauses": [{"atSeconds": 400, "durationSeconds": 60}]},
                 "fights": [FIGHT], "draft": {"turns": [{"order": 1}]},
                 "players": [{"side": "BLUE", "heroId": "h1", "playerId": "p1"}],
                 "builds": [{"side": "RED", "heroId": "h3", "steps": [{"item": {"id": "i"}}]}]}

        content, done = merged(game(), fills)

        self.assertEqual(done, ["start", "pauses", "fights", "draft", "player", "build"])
        self.assertEqual(content["sourceTimestampSeconds"], 1200)
        self.assertEqual(content["sides"][0]["participants"][0]["playerId"], "p1")

    def test_what_the_game_already_has_is_left_as_it_is(self):
        fills = {"start": {"sourceTimestampSeconds": 1200, "pauses": []}, "fights": [FIGHT],
                 "draft": {"turns": [{"order": 1}]}, "players": [{"side": "BLUE", "heroId": "h2", "playerId": "p9"}]}
        recorded = game(sourceTimestampSeconds=900, timeline={"fights": [{"id": "mine"}]},
                        draft={"turns": [{"order": 1, "hero": {"id": "x"}}]})

        content, done = merged(recorded, fills)

        self.assertEqual(done, [])
        self.assertEqual(content, recorded)

    def test_a_player_already_seated_elsewhere_is_not_seated_twice(self):
        content, done = merged(game(), {"players": [{"side": "BLUE", "heroId": "h1", "playerId": "p2"}]})

        self.assertEqual(done, [])
        self.assertNotIn("playerId", content["sides"][0]["participants"][0])


if __name__ == "__main__":
    unittest.main()
