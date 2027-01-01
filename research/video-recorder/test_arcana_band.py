import os
import unittest

import cv2
import numpy as np

import arcana_band as band
import kept_pictures

RED_KINDS = [
    {"id": "crit", "name": "Đỏ III Tỷ lệ chí mạng", "tier": 3, "color": "RED"},
    {"id": "crit-damage", "name": "Đỏ III Tỷ lệ chí mạng/Sát thương chí mạng", "tier": 3, "color": "RED"},
    {"id": "speed-crit", "name": "Đỏ III Tốc đánh/Tỷ lệ chí mạng", "tier": 3, "color": "RED"},
    {"id": "attack", "name": "Đỏ III Công vật lý", "tier": 3, "color": "RED"},
    {"id": "attack-pierce", "name": "Đỏ III Công vật lý/Xuyên giáp", "tier": 3, "color": "RED"},
    {"id": "tank", "name": "Đỏ III Tốc đánh/Máu tối đa/Giáp", "tier": 3, "color": "RED"},
    {"id": "old-crit", "name": "Đỏ II Tỷ lệ chí mạng", "tier": 2, "color": "RED"},
]
PURPLE_KINDS = [
    {"id": "steal", "name": "Tím III Hút máu", "tier": 3, "color": "PURPLE"},
    {"id": "magic-steal", "name": "Tím III Hút máu phép", "tier": 3, "color": "PURPLE"},
    {"id": "steal-defense", "name": "Tím III Hút máu/Giáp phép", "tier": 3, "color": "PURPLE"},
]


def kinds():
    return band.Kinds(RED_KINDS + PURPLE_KINDS)


class KindsTest(unittest.TestCase):
    def test_the_band_s_short_names_of_stats_name_the_kind(self):
        self.assertEqual(kinds().kind("RED", "Ti lệ chỉ mạng ST chí mạng"), ("crit-damage", 2))

    def test_a_name_read_without_accents_or_with_a_letter_missed_still_names_its_kind(self):
        self.assertEqual(kinds().kind("PURPLE", "Hút mu"), ("steal", 1))

    def test_three_stats_with_the_health_named_short_name_their_kind(self):
        self.assertEqual(kinds().kind("RED", "Tắc đánh Mấu Giáp"), ("tank", 3))

    def test_a_kind_of_another_colour_or_tier_is_never_taken(self):
        self.assertIsNone(kinds().kind("PURPLE", "Tỉ lệ chí mạng"))
        self.assertEqual(kinds().kind("RED", "Tỉ lệ chí mạng"), ("crit", 1))

    def test_text_that_names_no_kind_is_not_taken(self):
        self.assertIsNone(kinds().kind("RED", "Đường giữa"))


class KindLinesTest(unittest.TestCase):
    def test_a_line_read_twice_or_in_pieces_counts_once_by_its_fullest_reading(self):
        text, n, centred = band.kind_lines([("Tốc đánh", 18), ("Ti lệ chí mạng", 36), ("„ Ti lệ chí mạng", 35),
                                            ("T", 36)], 27)
        self.assertEqual((text, n, centred), ("Tốc đánh „ Ti lệ chí mạng", 2, True))

    def test_a_speck_of_one_letter_is_no_line(self):
        self.assertEqual(band.kind_lines([("Hút mu", 26), ("D", 43)], 27), ("Hút mu", 1, True))

    def test_lines_standing_off_the_row_s_middle_leave_one_unread(self):
        # The second of two lines was missed: the first stands above the middle.
        _, n, centred = band.kind_lines([("Công vật lý", 19)], 27)
        self.assertEqual((n, centred), (1, False))

    def test_no_lines_give_no_text(self):
        self.assertEqual(band.kind_lines([], 27), ("", 0, False))


class CountsTest(unittest.TestCase):
    def test_one_kind_in_a_row_counts_ten(self):
        self.assertEqual(band.counts_of([{}]), (10,))

    def test_two_kinds_take_the_pair_adding_up_to_ten_that_fits_best(self):
        a = {d: 0.6 for d in range(1, 10)} | {7: 0.98, 8: 0.9}
        b = {d: 0.6 for d in range(1, 10)} | {3: 0.97, 5: 0.92}
        self.assertEqual(band.counts_of([a, b]), (7, 3))

    def test_two_pairs_fitting_about_as_well_give_no_counts(self):
        a = {d: 0.6 for d in range(1, 10)} | {7: 0.95, 8: 0.95}
        b = {d: 0.6 for d in range(1, 10)} | {3: 0.95, 2: 0.95}
        self.assertIsNone(band.counts_of([a, b]))

    @unittest.skipUnless(os.path.exists(band.DIGITS), kept_pictures.PULL)
    def test_the_kept_digits_name_the_badges_they_were_taken_from(self):
        digits = cv2.imread(band.DIGITS, cv2.IMREAD_GRAYSCALE).astype(np.float32)
        side = band.DIGIT_SIDE
        for n in range(9):
            badge = np.zeros((2 * band.BADGE_HALF * band.BADGE_ZOOM,) * 2, np.float32)
            x = band.DIGIT_FROM + 6
            badge[20:20 + digits.shape[0], x:x + side] = digits[:, n * side:(n + 1) * side]
            scores = band.digit_scores(badge)
            self.assertEqual(max(scores, key=scores.get), n + 1)


@unittest.skipUnless(os.path.exists(band.BACKGROUND), kept_pictures.PULL)
class ShowsBandTest(unittest.TestCase):
    def test_a_frame_with_the_band_s_background_shows_it(self):
        background, _ = band._picture()
        frame = np.zeros((1080, 1920, 3), np.uint8)
        width, height = 1920 - band.LEFT, band.BOTTOM - band.TOP
        frame[band.TOP:band.BOTTOM, band.LEFT:] = cv2.resize(background.astype(np.uint8), (width, height),
                                                              interpolation=cv2.INTER_CUBIC)
        self.assertTrue(band.shows_band(frame))

    def test_a_frame_of_the_game_does_not(self):
        rng = np.random.default_rng(3)
        small = rng.integers(0, 255, (60, 120, 3), np.uint8)
        frame = cv2.resize(small, (1920, 1080), interpolation=cv2.INTER_CUBIC)
        self.assertFalse(band.shows_band(frame))


if __name__ == "__main__":
    unittest.main()
