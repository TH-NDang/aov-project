import unittest
from types import SimpleNamespace

import end_stats

WORD_X = 1360
WORD_ROWS = [("K/D/A", 420), ("GOLD", 480), ("TOWER", 540), ("DRAGON", 600), ("SLAYER", 660), ("BOSS", 720)]
TEAMS = [{"K/D/A": "8/12/17", "GOLD": "47,942", "TOWER": "5", "DRAGON": "2", "SLAYER": "1", "BOSS": "0"},
         {"K/D/A": "12/8/29", "GOLD": "52,868", "TOWER": "8", "DRAGON": "2", "SLAYER": "3", "BOSS": "0"}]
LEFT = [("ADONIS", (0, 3, 4), "27k", "54k"), ("VILLING", (5, 1, 2), "81k", "94k"), ("ALIYAH", (1, 3, 4), "71k", "44k"),
        ("TIENPHAT", (0, 3, 2), "65k", "50k"), ("PHUHOANG", (2, 2, 5), "56k", "151k")]
RIGHT = [("LIBRA", (4, 2, 3), "65k", "46k"), ("STARK", (3, 1, 5), "60k", "60k"), ("ZET", (0, 2, 8), "112k", "55k"),
         ("SEA", (5, 2, 4), "119k", "78k"), ("NAMMILK", (0, 1, 9), "50k", "81k")]


def line(text, x, y, w=60, h=26):
    return SimpleNamespace(text=text, box=(x, y, w, h), confidence=0.9)


def screen(left=LEFT, right=RIGHT, damage_at=(45, 75), extra=()):
    """The lines a reader gives for a stats screen: the words in a column, each team's numbers beside them, and the
    players' K/D/A, names and damage in two columns."""
    lines = []
    for word, y in WORD_ROWS:
        lines.append(line(word, WORD_X, y, 150, 40))
        lines.append(line(TEAMS[0][word], WORD_X - 300, y + 5, 90, 30))
        lines.append(line(TEAMS[1][word], WORD_X + 270, y + 5, 90, 30))
    for column, (players, x) in enumerate(((left, 250), (right, 590))):
        for i, (name, kda, dealt, taken) in enumerate(players):
            y = 300 + 115 * i
            text = "/".join(map(str, kda))
            lines.append(line(f"{name} {text}" if column == 0 else f"{text} {name}", x, y, 160, 30))
            for number, dy in zip((dealt, taken), damage_at):
                lines.append(line(number, x + 50, y + dy, 50, 22))
    return lines + list(extra)


PEOPLE = {"BLUE": [{"id": f"b{i}", "name": p[0], "names": []} for i, p in enumerate(LEFT)],
          "RED": [{"id": f"r{i}", "name": p[0], "names": []} for i, p in enumerate(RIGHT)]}


class WordsTest(unittest.TestCase):
    def test_the_words_are_found_however_the_reader_spells_them(self):
        self.assertEqual(end_stats.word_of("SLAVER"), "slayers")
        self.assertEqual(end_stats.word_of("TOWER:"), "towers")
        self.assertEqual(end_stats.word_of("K/D/A"), "kda")
        self.assertIsNone(end_stats.word_of("ADONIS"))

    def test_a_word_read_together_with_the_number_beside_it_leaves_that_number_to_its_team(self):
        lines = [line("5 TOWER", WORD_X - 300, 535, 600, 50)] + screen()
        left, right, _ = end_stats.team_rows(lines, end_stats.words_of(lines))
        self.assertEqual((left["towers"], right["towers"]), (5, 8))

    def test_gold_is_read_in_full_or_in_thousands(self):
        self.assertEqual(end_stats.gold_of("47,942"), 47942)
        self.assertEqual(end_stats.gold_of("28.337"), 28337)
        self.assertEqual(end_stats.gold_of("46.2k"), 46200)

    def test_gold_no_team_ends_a_game_with_is_a_misread(self):
        for text in ("0", "500", "5000", "8.8k", "646,257"):
            self.assertIsNone(end_stats.gold_of(text), text)

    def test_a_player_s_kda_is_read_with_the_letters_a_screen_s_digits_are_taken_for(self):
        self.assertEqual(end_stats.kda_of("VILLING S/1/2"), ((5, 1, 2), "VILLING"))

    def test_a_frame_without_the_words_is_no_screen(self):
        self.assertIsNone(end_stats.read([line("ADONIS 0/3/4", 250, 300)]))

    def test_the_k_of_k_d_a_read_as_an_r_or_a_w_still_makes_the_word(self):
        self.assertEqual(end_stats.word_of("R/D/A"), "kda")
        self.assertEqual(end_stats.word_of("W/D/A"), "kda")


class ReadTest(unittest.TestCase):
    def test_each_team_gets_the_numbers_beside_the_words(self):
        teams = end_stats.read(screen())["teams"]
        self.assertEqual(teams[0], {"kda": (8, 12, 17), "gold": 47942, "towers": 5, "dragons": 2, "slayers": 1,
                                    "bosses": 0})
        self.assertEqual(teams[1]["kda"], (12, 8, 29))
        self.assertEqual(teams[1]["gold"], 52868)

    def test_each_player_gets_the_kda_and_damage_of_its_row(self):
        players = end_stats.read(screen())["players"]
        self.assertEqual([(p["name"], p["kda"], p["dealt"], p["taken"]) for p in players[:2]],
                         [("ADONIS", (0, 3, 4), 27000, 54000), ("VILLING", (5, 1, 2), 81000, 94000)])
        self.assertEqual((players[7]["name"], players[7]["dealt"], players[7]["taken"]), ("ZET", 112000, 55000))

    def test_damage_shown_above_the_rows_is_found_too(self):
        players = end_stats.read(screen(damage_at=(-80, -40)))["players"]
        self.assertEqual([(p["dealt"], p["taken"]) for p in players[:3]], [(27000, 54000), (81000, 94000),
                                                                           (71000, 44000)])

    def test_two_reads_of_one_number_that_disagree_leave_it_empty(self):
        other = line("21k", 300, 300 + 45, 50, 22)
        players = end_stats.read(screen(extra=[other]))["players"]
        self.assertEqual((players[0]["dealt"], players[0]["taken"]), (None, 54000))

    def test_a_read_that_took_the_k_for_a_one_does_not_count(self):
        wide = line("271", 295, 300 + 45, 66, 22)
        players = end_stats.read(screen(extra=[wide]))["players"]
        self.assertEqual(players[0]["dealt"], 27000)

    def test_a_number_too_small_for_a_game_is_left_empty(self):
        left = [("ADONIS", (0, 3, 4), "1k", "54k")] + LEFT[1:]
        self.assertIsNone(end_stats.read(screen(left=left))["players"][0]["dealt"])


class ScreenTest(unittest.TestCase):
    def settle(self, *frames):
        s = end_stats.Screen(PEOPLE)
        for lines in frames:
            s.add(end_stats.read(lines))
        return s.result()

    def test_the_frames_give_each_side_its_numbers_and_its_players(self):
        result = self.settle(screen(), screen())
        self.assertEqual(result["sides"]["BLUE"]["kills"], 8)
        self.assertEqual(result["sides"]["RED"]["gold"], 52868)
        zet = next(p for p in result["players"] if p["playerId"] == "r2")
        self.assertEqual((zet["side"], zet["kills"], zet["assists"], zet["damageDealt"]), ("RED", 0, 8, 112000))

    def test_the_frames_give_each_side_its_towers_and_objectives(self):
        result = self.settle(screen(), screen())
        self.assertEqual((result["sides"]["BLUE"]["towers"], result["sides"]["RED"]["towers"]), (5, 8))
        self.assertEqual(result["sides"]["BLUE"]["dragons"], 2)

    def test_one_name_read_badly_names_the_one_seated_player_left(self):
        left = [("ADONIS", (0, 3, 4), "27k", "54k"), ("VXQQW", (5, 1, 2), "81k", "94k")] + LEFT[2:]
        s = end_stats.Screen(PEOPLE, {"BLUE": [f"b{i}" for i in range(5)]})
        s.add(end_stats.read(screen(left=left)))
        villing = next(p for p in s.result()["players"] if p["playerId"] == "b1")
        self.assertEqual((villing["kills"], villing["damageDealt"]), (5, 81000))

    def test_a_team_without_a_roster_still_gets_its_numbers(self):
        s = end_stats.Screen({"BLUE": PEOPLE["BLUE"], "RED": []})
        s.add(end_stats.read(screen()))
        result = s.result()
        self.assertEqual(result["sides"]["RED"]["gold"], 52868)
        self.assertEqual({p["side"] for p in result["players"]}, {"BLUE"})

    def test_players_whose_kda_does_not_add_up_to_their_team_s_lose_it(self):
        left = [("ADONIS", (1, 3, 4), "27k", "54k")] + LEFT[1:]
        result = self.settle(screen(left=left), screen(left=left))
        adonis = next(p for p in result["players"] if p["playerId"] == "b0")
        self.assertIsNone(adonis["kills"])
        self.assertEqual(adonis["damageDealt"], 27000)
        self.assertEqual(next(p for p in result["players"] if p["playerId"] == "r0")["kills"], 4)

    def test_a_kda_misread_in_most_frames_takes_the_reading_that_adds_up(self):
        misread = [("ADONIS", (8, 3, 4), "27k", "54k")] + LEFT[1:]
        result = self.settle(screen(left=misread), screen(left=misread), screen())
        adonis = next(p for p in result["players"] if p["playerId"] == "b0")
        self.assertEqual((adonis["kills"], adonis["deaths"], adonis["assists"]), (0, 3, 4))

    def test_a_value_two_frames_read_differently_is_left_out(self):
        changed = [("ADONIS", (0, 3, 4), "29k", "54k")] + LEFT[1:]
        result = self.settle(screen(), screen(left=changed))
        adonis = next(p for p in result["players"] if p["playerId"] == "b0")
        self.assertIsNone(adonis["damageDealt"])
        self.assertEqual(adonis["damageTaken"], 54000)

    def test_a_team_kda_that_does_not_mirror_the_other_team_s_is_left_out(self):
        saved = TEAMS[1]["K/D/A"]
        TEAMS[1]["K/D/A"] = "12/9/29"
        try:
            result = self.settle(screen(), screen())
        finally:
            TEAMS[1]["K/D/A"] = saved
        self.assertIsNone(result["sides"]["BLUE"]["kills"])
        self.assertTrue(all(p["kills"] is None for p in result["players"]))


# A broadcast's own table: VICTORY and DEFEAT, then two columns of five players, a page of K/D/A and gold and a page of
# damage in full.
TABLE_LEFT = [("IB.Racha", (0, 4, 4), 4692, 41870, 95458), ("IB.Qwerty", (0, 3, 2), 6383, 28143, 40990),
              ("IB.Hgg", (1, 3, 4), 6387, 60702, 39762), ("IB.sharif", (2, 1, 2), 7017, 49392, 39773),
              ("IB.Tennz", (3, 3, 0), 7120, 34636, 65985)]
TABLE_RIGHT = [("ST.iZK", (1, 0, 12), 6047, 26752, 42573), ("ST.TNTX", (2, 2, 8), 7562, 69374, 66710),
               ("ST.ChweG", (0, 3, 5), 7211, 51956, 32327), ("ST.Nunewz", (3, 1, 6), 8702, 41227, 47783),
               ("ST.Diablo", (8, 0, 5), 9544, 96562, 23504)]
TABLE_PEOPLE = {"BLUE": [{"id": f"b{i}", "name": p[0].split(".")[1], "names": []} for i, p in enumerate(TABLE_LEFT)],
                "RED": [{"id": f"r{i}", "name": p[0].split(".")[1], "names": []} for i, p in enumerate(TABLE_RIGHT)]}
# Where each column's names and numbers start, and the height of the first row.
TABLE_X = ((466, 648, 626, 781), (1257, 1440, 1414, 1574))
TABLE_ROW, TABLE_PITCH = 305, 113


def banner():
    return [line("VICTORY", 304, 127, 240, 40), line("DEFEAT", 1368, 128, 170, 40), line("MATCH 12 | GAME 1", 835, 200)]


def kda_page(left=TABLE_LEFT, right=TABLE_RIGHT, extra=()):
    """The lines of the first page: each row's name, and its K/D/A and gold read whole and in a tile."""
    lines = banner()
    for players, (name_x, start, _, _) in zip((left, right), TABLE_X):
        for i, (name, kda, gold, _, _) in enumerate(players):
            y = TABLE_ROW + TABLE_PITCH * i
            lines.append(line(name, name_x, y, 120, 26))
            text = " / ".join(map(str, kda + (gold,)))
            lines += [line(text, start, y - 4, 160, 26), line(text, start + 2, y - 3, 158, 26)]
    return lines + list(extra)


def damage_page(left=TABLE_LEFT, right=TABLE_RIGHT, extra=()):
    """The lines of the second page: each row's name, under it the damage dealt and taken and the team fights."""
    lines = banner()
    for players, (name_x, _, taken_x, fights_x) in zip((left, right), TABLE_X):
        for i, (name, _, _, dealt, taken) in enumerate(players):
            y = TABLE_ROW + TABLE_PITCH * i
            lines.append(line(name, name_x, y, 120, 26))
            for x, value in ((name_x, dealt), (taken_x, taken)):
                lines += [line(str(value), x, y + 24, 80, 26), line(str(value), x + 1, y + 25, 80, 26)]
            lines += [line("4", fights_x, y + 24, 14, 26), line("19.5 %", name_x + 30, y + 60, 70, 22)]
    return lines + list(extra)


class TableTest(unittest.TestCase):
    def test_the_first_page_gives_each_player_k_d_a_and_gold(self):
        reading = end_stats.read(kda_page())
        self.assertEqual(reading["shows"], ("kda", "gold"))
        self.assertEqual([(p["name"], p["kda"], p["gold"]) for p in reading["players"][:2]],
                         [("IB.Racha", (0, 4, 4), 4692), ("IB.Qwerty", (0, 3, 2), 6383)])
        self.assertEqual(reading["players"][9]["kda"], (8, 0, 5))

    def test_a_read_that_lost_a_slash_still_counts(self):
        self.assertEqual(end_stats.kda_gold_of("LNXFimAAR 0 5 / 3 / 9229"), ((0, 5, 3, 9229), "LNXFimAAR"))
        self.assertIsNone(end_stats.kda_gold_of("0 5 3 / 9229"))

    def test_a_zero_run_into_the_next_count_is_two_counts(self):
        self.assertEqual(end_stats.kda_gold_of("01/1/7020"), ((0, 1, 1, 7020), ""))
        self.assertEqual(end_stats.kda_gold_of("10 / 0 / 5 / 6047"), ((10, 0, 5, 6047), ""))

    def test_a_read_that_starts_after_the_column_lost_its_first_number(self):
        y = TABLE_ROW + TABLE_PITCH * 3
        shifted = [line("1 1 / 6 / 8702", 1460, y - 4, 140, 26), line("1 1 / 6 / 8702", 1461, y - 4, 140, 26)]
        right = TABLE_RIGHT[:3] + [("ST.Nunewz", (3, 1, 6), 8702, 0, 0)] + TABLE_RIGHT[4:]
        lines = [l for l in kda_page(right=right) if not (l.box[0] >= 1440 and abs(l.box[1] - (y - 4)) < 3)]
        reading = end_stats.read(lines + shifted)
        self.assertIsNone(reading["players"][8]["kda"])

    def test_a_read_that_starts_a_little_before_the_column_still_counts(self):
        y = TABLE_ROW + TABLE_PITCH * 4
        lines = [l for l in kda_page() if not (l.box[0] in (648, 650) and abs(l.box[1] - (y - 4)) < 3)]
        early = [line("3 3 / 0 / 7120", 625, y - 4, 180, 26), line("IB.Tennz 3 / 3 / 0 / 7120", 463, y - 4, 330, 26)]
        self.assertEqual(end_stats.read(lines + early)["players"][4]["kda"], (3, 3, 0))

    def test_the_second_page_gives_the_damage_dealt_left_of_the_damage_taken(self):
        reading = end_stats.read(damage_page())
        self.assertEqual(reading["shows"], ("dealt", "taken"))
        self.assertEqual([(p["name"], p["dealt"], p["taken"]) for p in reading["players"][:1]],
                         [("IB.Racha", 41870, 95458)])
        self.assertEqual(reading["players"][9]["dealt"], 96562)

    def test_a_number_under_the_table_is_not_a_row(self):
        reading = end_stats.read(damage_page(extra=[line("2026", 1228, 1012, 60, 26)]))
        self.assertEqual(reading["players"][4]["taken"], 65985)

    def test_rows_without_the_banner_are_no_table(self):
        self.assertIsNone(end_stats.read(kda_page()[3:]))


class TableScreenTest(unittest.TestCase):
    def settle(self, *frames):
        s = end_stats.Screen(TABLE_PEOPLE)
        for lines in frames:
            s.add(end_stats.read(lines))
        return s, s.result()

    def test_each_page_settles_over_its_own_frames(self):
        _, result = self.settle(kda_page(), kda_page(), damage_page())
        racha = next(p for p in result["players"] if p["playerId"] == "b0")
        self.assertEqual((racha["kills"], racha["deaths"], racha["assists"], racha["gold"], racha["damageDealt"],
                          racha["damageTaken"]), (0, 4, 4, 4692, 41870, 95458))

    def test_a_team_s_k_d_a_is_its_players_sum(self):
        _, result = self.settle(kda_page(), damage_page())
        self.assertEqual((result["sides"]["BLUE"]["kills"], result["sides"]["BLUE"]["deaths"]), (6, 14))
        self.assertEqual(result["sides"]["RED"]["assists"], 36)
        self.assertIsNone(result["sides"]["RED"]["gold"])

    def test_teams_whose_k_d_a_do_not_mirror_lose_them(self):
        left = [("IB.Racha", (1, 4, 4), 4692, 41870, 95458)] + TABLE_LEFT[1:]
        _, result = self.settle(kda_page(left=left), damage_page())
        self.assertIsNone(result["sides"]["BLUE"]["kills"])
        self.assertTrue(all(p["kills"] is None for p in result["players"]))
        self.assertEqual(next(p for p in result["players"] if p["playerId"] == "b0")["gold"], 4692)

    def test_the_screen_is_whole_once_both_pages_showed(self):
        s, _ = self.settle(kda_page(), kda_page())
        self.assertFalse(s.whole())
        s.add(end_stats.read(damage_page()))
        self.assertTrue(s.whole())

    def test_a_stats_screen_is_whole_at_once(self):
        s = end_stats.Screen(PEOPLE)
        s.add(end_stats.read(screen()))
        self.assertTrue(s.whole())


if __name__ == "__main__":
    unittest.main()
