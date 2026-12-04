import unittest

from reader.names import Name, find_names, plain

ARCANA = [Name("a1", "arcana", "Hủy Diệt"), Name("a2", "arcana", "Tàn Sát"), Name("a3", "arcana", "Diệt"),
          Name("a4", "arcana", "Ma Pháp"), Name("a5", "arcana", "Ma Pháp Hộ Thể")]


class NamesTest(unittest.TestCase):
    def test_plain_drops_marks_case_and_punctuation(self):
        self.assertEqual(plain("  Hủy  Diệt!  "), "huy diet")
        self.assertEqual(plain("Đầu Khỉ"), "dau khi")

    def test_finds_a_name_read_without_its_marks(self):
        hits = find_names(["Huy Diet"], ARCANA)
        self.assertEqual([h.name.id for h in hits], ["a1"])

    def test_finds_a_name_with_one_wrong_letter_inside_a_longer_line(self):
        hits = find_names(["Ngọc: Tàn Sat x10 công vật lý"], ARCANA)
        self.assertEqual([h.name.id for h in hits], ["a2"])
        self.assertEqual(hits[0].count, 10)

    def test_takes_the_longer_name_over_the_name_inside_it(self):
        self.assertEqual([h.name.id for h in find_names(["Ma Pháp Hộ Thể"], ARCANA)], ["a5"])
        self.assertEqual([h.name.id for h in find_names(["Hủy Diệt"], ARCANA)], ["a1"])

    def test_finds_nothing_in_unrelated_text(self):
        self.assertEqual(find_names(["Saigon Phantom 2 - 1 Boom Esports", "Level 7"], ARCANA), [])

    def test_does_not_look_for_a_name_of_one_letter(self):
        players = [Name("p1", "player", "Weiyu"), Name("p1", "player", "X")]
        self.assertEqual([(h.name.text, h.line) for h in find_names(["x", "DCG WEIYU"], players)], [("Weiyu", 1)])

    def test_reads_a_count_written_before_the_name(self):
        hits = find_names(["10x Hủy Diệt"], ARCANA)
        self.assertEqual([(h.name.id, h.count) for h in hits], [("a1", 10)])


if __name__ == "__main__":
    unittest.main()
