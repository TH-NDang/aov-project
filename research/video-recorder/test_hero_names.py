import unittest

from hero_names import Names

HEROES = [{"id": "s", "name": "Stuart", "code": "stuart", "former": ["The Joker"]},
          {"id": "h", "name": "Helen", "code": "helen", "former": []},
          {"id": "l", "name": "Lữ Bố", "code": "lu-bu", "former": []},
          {"id": "y", "name": "Y’bneth", "code": "ybneth", "former": []}]


def game(blue_picks, blue_bans=()):
    return {"sides": [{"side": "BLUE", "bans": list(blue_bans), "participants": [{"hero": h} for h in blue_picks]},
                      {"side": "RED", "bans": [], "participants": []}]}


class NamesTest(unittest.TestCase):
    names = Names(HEROES)

    def test_a_selection_with_an_id_keeps_it(self):
        self.assertEqual(self.names.id_of({"id": "x", "name": "The Joker"}), "x")

    def test_a_former_name_resolves_to_the_hero_it_became(self):
        self.assertEqual(self.names.id_of({"id": None, "name": "The Joker"}), "s")

    def test_an_imported_name_resolves_through_the_admin_table(self):
        self.assertEqual(self.names.id_of({"name": "Peura"}), "h")

    def test_accents_apostrophes_and_separators_do_not_matter(self):
        self.assertEqual(self.names.id_of({"name": "Lu Bu"}), "l")
        self.assertEqual(self.names.id_of({"name": "Y'bneth"}), "y")

    def test_an_unknown_name_resolves_to_nothing(self):
        self.assertIsNone(self.names.id_of({"name": "Mortos"}))
        self.assertIsNone(self.names.id_of({"name": " "}))

    def test_resolved_content_carries_ids_and_the_record_stays_as_it_was(self):
        record = game([{"id": None, "name": "The Joker"}], [{"id": None, "name": "Payna"}])

        resolved = self.names.resolved(record)

        self.assertEqual(resolved["sides"][0]["participants"][0]["hero"]["id"], "s")
        self.assertEqual(resolved["sides"][0]["bans"][0]["id"], "h")
        self.assertIsNone(record["sides"][0]["participants"][0]["hero"]["id"])

    def test_a_read_hero_is_written_as_the_record_names_it(self):
        record = game([{"id": None, "name": "The Joker"}])

        self.assertEqual(self.names.selection_in(record, "BLUE", "s"), {"id": None, "name": "The Joker"})
        self.assertIsNone(self.names.selection_in(record, "RED", "s"))


if __name__ == "__main__":
    unittest.main()
