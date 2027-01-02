import unittest

from score_line import fit, gains


def sure(*numbers):
    return [{} if n is None else {n: 0.0} for n in numbers]


class FitTest(unittest.TestCase):
    def test_a_lost_digit_does_not_take_the_score_back(self):
        self.assertEqual(fit(sure(9, 12, 14, 4, 14, 15)), [9, 12, 14, 14, 14, 15])

    def test_a_number_read_too_high_once_is_not_a_leap(self):
        self.assertEqual(fit(sure(0, 0, 7, 1, 2)), [0, 0, 0, 1, 2])

    def test_a_second_guess_is_taken_where_the_first_cannot_be(self):
        self.assertEqual(fit([{0: 0.0}, {8: 0.0, 0: 0.2}, {0: 0.0}, {1: 0.0}]), [0, 0, 0, 1])

    def test_the_known_end_settles_a_doubtful_last_reading(self):
        self.assertEqual(fit(sure(3, 5, 9), final=6)[:2], [3, 5])
        self.assertLessEqual(fit(sure(3, 5, 9), final=6)[2], 6)


class GainsTest(unittest.TestCase):
    def test_a_kill_lies_between_the_last_old_and_the_first_new_number(self):
        readings = sure(0, 1, None, 3)

        self.assertEqual(gains("KILL", "RED", [20, 35, 50, 65], readings, fit(readings)),
                         [("KILL", "RED", 1, 20, 35), ("KILL", "RED", 2, 35, 65)])

    def test_kills_after_the_last_frame_lie_before_the_end_of_the_game(self):
        readings = sure(0, 1)

        self.assertEqual(gains("KILL", "RED", [20, 35], readings, fit(readings), end=46, final=4),
                         [("KILL", "RED", 1, 20, 35), ("KILL", "RED", 3, 35, 46)])

    def test_frames_that_stop_long_before_the_end_tell_nothing_of_the_last_kills(self):
        readings = sure(0, 1)

        self.assertEqual(gains("KILL", "RED", [20, 35], readings, fit(readings), end=500, final=4),
                         [("KILL", "RED", 1, 20, 35)])


if __name__ == "__main__":
    unittest.main()
