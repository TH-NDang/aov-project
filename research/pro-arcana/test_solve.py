import json
from pathlib import Path
import tempfile
import unittest

from PIL import Image

from arcana import load
import from_run
import read_row
import solve

HERE = Path(__file__).resolve().parent
CATALOG = load()

# A strip of the game's screen, which is not in git: it comes with the private source collection of the reading tools.
KILGROTH_ROW = HERE / "fixtures" / "kilgroth-row.png"
with_kilgroth_row = unittest.skipUnless(
    KILGROTH_ROW.exists(),
    "pull the pictures of the reading tools first: pnpm sources:sync pull --collection anh-cong-cu-doc-anh "
    "--to ../../../research --apply, in frontend/apps/admin-aov",
)

# The owner's Kil'Groth page (2026-12-11): level 70, red II x5, red II x5, purple III x10, green II x10.
KILGROTH_STATS = {"physical-attack": 6, "armor-penetration": 40, "movement-speed": 10, "critical-chance": 3.5,
                  "critical-damage": 11.5, "attack-speed": 15}
KILGROTH_SLOTS = [{"color": "RED", "tier": 2, "count": 5}, {"color": "RED", "tier": 2, "count": 5},
                  {"color": "PURPLE", "tier": 3, "count": 10}, {"color": "GREEN", "tier": 2, "count": 10}]
KILGROTH = {(40228, 5), (40222, 5), (40053, 10), (40272, 10)}


def kilgroth_screen():
    """The row strip of the owner's screenshot put back where it stands on its 2247x1011 screen."""
    screen = Image.new("RGB", (2247, 1011), (20, 24, 60))
    with Image.open(KILGROTH_ROW) as strip:
        screen.paste(strip.convert("RGB"), (1438, 556))
    return screen


def picked(result, index=0):
    return {(a["icon"], a["count"]) for a in result["solutions"][index]["arcana"]}


class CatalogTest(unittest.TestCase):
    def test_ninety_arcana_in_ten_look_alike_groups(self):
        self.assertEqual(90, len(CATALOG))
        groups = {(a.color, a.symbol) for a in CATALOG.values()}
        self.assertEqual(10, len(groups))
        # The tiers of a kind share stats' names and grow.
        for kind in {a.kind for a in CATALOG.values()}:
            tiers = sorted((a for a in CATALOG.values() if a.kind == kind), key=lambda a: a.tier)
            self.assertEqual([1, 2, 3], [a.tier for a in tiers])
            self.assertTrue(all(set(t.stats) == set(tiers[0].stats) for t in tiers))
            for key in tiers[0].stats:
                self.assertLess(tiers[0].stats[key], tiers[2].stats[key])


class SolveTest(unittest.TestCase):
    def test_the_owners_kilgroth_page_has_one_answer_without_its_symbols(self):
        result = solve.solve({"level": 70, "slots": KILGROTH_SLOTS, "stats": KILGROTH_STATS}, CATALOG)
        self.assertEqual("unique", result["status"])
        self.assertEqual(KILGROTH, picked(result))
        self.assertEqual([], result["problems"])

    def test_symbols_narrow_the_candidates(self):
        slots = [dict(s) for s in KILGROTH_SLOTS]
        slots[0]["symbol"], slots[1]["symbol"] = "feather", "crown"
        result = solve.solve({"slots": slots, "stats": KILGROTH_STATS}, CATALOG)
        self.assertEqual("unique", result["status"])
        self.assertEqual(40228, result["solutions"][0]["arcana"][0]["icon"])
        # A wrong symbol leaves no exact answer.
        slots[0]["symbol"] = "sword"
        self.assertEqual("none", solve.solve({"slots": slots, "stats": KILGROTH_STATS}, CATALOG)["status"])

    def test_a_stat_lost_by_ocr_still_points_at_the_page(self):
        stats = dict(KILGROTH_STATS)
        del stats["armor-penetration"]
        result = solve.solve({"slots": KILGROTH_SLOTS, "stats": stats}, CATALOG)
        self.assertEqual("none", result["status"])
        self.assertEqual(KILGROTH, picked(result))
        self.assertEqual(1, result["solutions"][0]["statsOff"])

    def test_a_level_that_does_not_add_up_is_reported(self):
        result = solve.solve({"level": 90, "slots": KILGROTH_SLOTS, "stats": KILGROTH_STATS}, CATALOG)
        self.assertTrue(any("cấp ngọc 90" in p for p in result["problems"]))

    def test_random_pages_are_found_again_from_their_sums(self):
        import random
        rng = random.Random(7)
        unique = 0
        for _ in range(300):
            chosen, slots = [], []
            for color in ("RED", "PURPLE", "GREEN"):
                tier = rng.choice([3, 3, 2])
                counts = rng.choice([[10], [5, 5], [6, 4], [7, 3], [4, 3, 3]])
                kinds = rng.sample([a for a in CATALOG.values() if a.color == color and a.tier == tier], len(counts))
                chosen += list(zip(kinds, counts))
                slots += [{"color": color, "tier": tier, "count": c} for c in counts]
            stats = {k: round(v, 1) for k, v in solve.totals(chosen).items()}
            result = solve.solve({"slots": slots, "stats": stats}, CATALOG)
            self.assertNotEqual("none", result["status"])
            truth = {(a.icon, c) for a, c in chosen}
            self.assertTrue(any({(a["icon"], a["count"]) for a in s["arcana"]} == truth for s in result["solutions"]))
            unique += result["status"] == "unique"
        self.assertGreater(unique, 290)


@with_kilgroth_row
class RowTest(unittest.TestCase):
    def test_reads_color_tier_and_count_of_each_slot(self):
        row = ["0.673 0.653 x5", "0.716 0.653 x5", "0.758 0.653 x10", "0.801 0.653 x10", "0.621 0.609 70"]
        found = read_row.counts_from_row(row, read_row.slots(kilgroth_screen()))
        self.assertEqual([(s["color"], s["tier"], s["count"]) for s in found],
                         [("RED", 2, 5), ("RED", 2, 5), ("PURPLE", 3, 10), ("GREEN", 2, 10)])


@with_kilgroth_row
class RunTest(unittest.TestCase):
    def test_a_run_folder_is_solved_combo_by_combo(self):
        with tempfile.TemporaryDirectory() as folder:
            run = Path(folder)
            (run / "pro-001").mkdir()
            kilgroth_screen().save(run / "pro-001" / "pro-001-1-ngoc.png")
            stats = [{"name": n, "key": k, "value": v, "unit": ""} for k, v in KILGROTH_STATS.items() for n in [k]]
            # The phone read no count under the last icon: the level fills it in.
            row = ["0.673 0.653 x5", "0.716 0.653 x5", "0.758 0.653 x10"]
            progress = {"heroes": {"pro-001": {"hero": "Kil'Groth", "arcana": {"1": {"level": 70, "stats": stats, "row": row}}}}}
            (run / "pro-progress.json").write_text(json.dumps(progress), encoding="utf-8")
            catalog = [{"code": "xanh-2-cong-vat-ly-xuyen-giap", "color": "GREEN", "tier": 2,
                        "stats": [{"key": "physical-attack", "value": 0.6}, {"key": "armor-penetration", "value": 4}]}]
            (run / "catalog.json").write_text(json.dumps(catalog), encoding="utf-8")
            from_run.main([str(run), "--catalog", str(run / "catalog.json")])
            solved = json.loads((run / "arcana-solved.json").read_text(encoding="utf-8"))
            self.assertEqual("unique", solved[0]["status"])
            arcana = solved[0]["solutions"][0]["arcana"]
            self.assertEqual(KILGROTH, {(a["icon"], a["count"]) for a in arcana})
            self.assertEqual("xanh-2-cong-vat-ly-xuyen-giap", next(a["code"] for a in arcana if a["icon"] == 40272))


if __name__ == "__main__":
    unittest.main()
