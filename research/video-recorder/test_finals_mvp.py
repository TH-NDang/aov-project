import unittest
from types import SimpleNamespace

import finals_mvp

PEOPLE = [{"id": "sry", "name": "SRY", "names": []}, {"id": "deawwy", "name": "Deawwy", "names": ["Deawy"]},
          {"id": "nunu", "name": "NuNu", "names": []}, {"id": "summer", "name": "Summer", "names": []}]


def line(text, x=100, y=100, w=200, h=30):
    return SimpleNamespace(text=text, box=(x, y, w, h), confidence=0.9)


def frame(second, *texts):
    """A frame whose lines stand far from each other."""
    return second, [line(text, y=100 + 90 * k) for k, text in enumerate(texts)]


class AwardTest(unittest.TestCase):
    def award(self, *texts):
        return finals_mvp.names_award(frame(0, *texts)[1])

    def test_the_award_is_known_by_its_words_on_captions_and_cheques(self):
        for text in ("FMVP", "FINAL MVP «", "Finals MVP", "FMVP OF PRO LEAGUE", "MVP of the Grand Final",
                     "MVP chung kết"):
            self.assertTrue(self.award("40,000", text), text)

    def test_the_award_is_known_with_the_letters_large_type_is_misread_as(self):
        for text in ("EMVP or PRO LEAGUE", "FMVE", "FMVPOF PRO LEAGUE", "VP OF PRO LEAGUE", "FINALIMMP", "RNAL MINP",
                     "FINALS MVD", "FINAI MYP"):
            self.assertTrue(self.award(text), text)

    def test_the_best_player_of_a_game_a_round_or_a_season_is_another_award(self):
        for text in ("MVP of the GAME", "MVP POINTS", "THE MVP", "MVP of Quarter Finals", "REGULAR SEASON MVP",
                     "HIGHLIGHTS"):
            self.assertFalse(self.award(text), text)

    def test_the_two_words_of_the_award_may_stand_on_two_lines(self):
        self.assertTrue(finals_mvp.names_award([line("FINAL", 100, 100, 200, 60), line("MVP", 120, 165, 160, 60)]))
        self.assertTrue(finals_mvp.names_award([line("FINALS", 100, 100, 200, 60), line("MVP", 330, 102, 160, 60)]))

    def test_the_first_word_of_the_award_may_be_cut_in_two(self):
        for first, second in (("FINAI", "LS MYP"), ("FINAL", "(S MYP"), ("FINAL", "LS MVP LITING")):
            lines = [line(first, 100, 100, 200, 60), line(second, 310, 102, 160, 60)]
            self.assertTrue(finals_mvp.names_award(lines), second)

    def test_two_words_far_from_each_other_are_not_the_award(self):
        self.assertFalse(finals_mvp.names_award([line("FINAL", 100, 100, 200, 60), line("MVP", 900, 600, 160, 60)]))


class LargeTest(unittest.TestCase):
    def test_the_names_on_the_shirts_of_a_line_of_players_are_left_out(self):
        cheque, shirt = line("FMVP OF PRO LEAGUE", h=40), line("Almonda", h=9)
        self.assertEqual(finals_mvp.large([cheque, shirt], 540), [cheque])


class HintTest(unittest.TestCase):
    def hint(self, *texts):
        return finals_mvp.hint(frame(0, *texts)[1], PEOPLE)

    def test_the_award_or_one_player_alone_is_worth_a_closer_look(self):
        self.assertEqual((self.hint("FINAL MVP", "SRY"), self.hint("DEAWWY")), ("award", "name"))

    def test_the_card_of_a_games_best_player_and_a_table_are_not(self):
        self.assertIsNone(self.hint("SRY", "K/D/A 5/2/9"))
        self.assertIsNone(self.hint("SRY", "DEAWWY"))


class NameTest(unittest.TestCase):
    def named(self, *texts):
        return finals_mvp.named(frame(0, *texts)[1], PEOPLE)

    def test_a_name_is_read_with_the_teams_tag_or_the_award_beside_it(self):
        self.assertEqual(self.named("BRU DEAWWY"), {"deawwy": "BRU DEAWWY"})
        self.assertEqual(self.named("FINAL MVP | SRY"), {"sry": "SRY"})

    def test_a_short_name_has_to_read_exactly(self):
        self.assertEqual(self.named("SRV", "NUNV"), {})

    def test_a_long_name_may_miss_a_letter(self):
        self.assertEqual(list(self.named("DEAWWV")), ["deawwy"])


class AwardOfTest(unittest.TestCase):
    def test_the_name_on_the_caption_of_the_award_is_sure(self):
        frames = [frame(10, "CHAMPIONS"), *(frame(t, "FINAL MVP", "SRY") for t in (20, 22, 24))]
        found = finals_mvp.award_of(frames, PEOPLE)
        self.assertEqual((found["playerId"], found["sure"]), ("sry", True))
        self.assertEqual((found["awardAt"], found["nameAt"]), ([20, 22, 24], [20, 22, 24]))

    def test_the_sign_of_a_fan_that_passes_in_one_frame_is_to_be_checked(self):
        frames = [frame(18, "CHAMPIONS"), frame(20, "FMVP", "SRY", "CHAMPIONS"), frame(22, "CHAMPIONS")]
        found = finals_mvp.award_of(frames, PEOPLE)
        self.assertEqual((found["playerId"], found["sure"]), ("sry", False))

    def test_the_name_on_the_stage_seconds_from_the_cheque_counts(self):
        frames = [frame(10, "DEAWWY"), frame(12, "DEAWWY"), frame(14, "BRU DEAWWY"), frame(30, "FMVP OF PRO LEAGUE")]
        found = finals_mvp.award_of(frames, PEOPLE)
        self.assertEqual((found["playerId"], found["sure"]), ("deawwy", True))

    def test_a_name_seen_once_away_from_the_award_is_to_be_checked(self):
        found = finals_mvp.award_of([frame(10, "DEAWWY"), frame(30, "FMVP")], PEOPLE)
        self.assertEqual((found["playerId"], found["sure"]), ("deawwy", False))

    def test_a_name_long_before_the_award_does_not_count(self):
        found = finals_mvp.award_of([frame(10, "DEAWWY"), frame(100, "FMVP")], PEOPLE)
        self.assertIsNone(found["playerId"])

    def test_a_frame_with_several_players_tells_nothing(self):
        found = finals_mvp.award_of([frame(20, "FMVP", "SRY", "NUNU", "DEAWWY")], PEOPLE)
        self.assertIsNone(found["playerId"])

    def test_two_players_named_as_often_are_to_be_checked(self):
        frames = [*(frame(t, "FMVP", "SRY") for t in (20, 22, 24)), *(frame(t, "FMVP", "NUNU") for t in (26, 28))]
        self.assertFalse(finals_mvp.award_of(frames, PEOPLE)["sure"])

    def test_a_name_that_only_resembles_the_text_is_proposed_and_never_sure(self):
        frames = [frame(10, "TEAWWV"), frame(12, "TEAWWV"), frame(14, "TEAWWV"), frame(30, "FMVP OF PRO LEAGUE")]
        found = finals_mvp.award_of(frames, PEOPLE)
        self.assertEqual((found["playerId"], found["text"], found["sure"]), ("deawwy", "TEAWWV", False))

    def test_nobody_is_proposed_where_two_names_resemble_the_text(self):
        people = PEOPLE + [{"id": "beawwz", "name": "Beawwz", "names": []}]
        self.assertIsNone(finals_mvp.award_of([frame(10, "TEAWWV"), frame(30, "FMVP")], people)["playerId"])

    def test_a_part_of_the_champions_cheque_is_nobodys_name(self):
        people = PEOPLE + [{"id": "almond", "name": "AlmondP", "names": []}]
        self.assertIsNone(finals_mvp.award_of([frame(10, "AMPION"), frame(30, "FMVP")], people)["playerId"])

    def test_nothing_is_told_without_the_award(self):
        self.assertIsNone(finals_mvp.award_of([frame(10, "MVP of the GAME", "SRY")], PEOPLE))

    def test_a_player_named_like_the_tournament_is_not_told(self):
        told = finals_mvp.told(PEOPLE, "RoV Pro League 2026 Summer")
        self.assertEqual([p["id"] for p in told], ["sry", "deawwy", "nunu"])


if __name__ == "__main__":
    unittest.main()
