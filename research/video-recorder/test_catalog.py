import unittest
from unittest import mock

import catalog


def patch(code, variant, on=None, region="VN", at=None):
    markets = [{"region": region, "effectiveOn": on}] if on else []
    return {"code": code, "variantId": variant, "markets": markets, "effectiveAt": at}


PATCHES = [patch("2026-12-10", "v3", "2026-12-10"), patch("2026-09-29", "v2", "2026-09-29"),
           patch("2025-05-15", "v1", "2025-05-15")]


class PatchOnTest(unittest.TestCase):
    def on(self, day, rows=PATCHES):
        with mock.patch.object(catalog, "_rows", lambda *args: rows):
            return catalog.patch_on("https://wiki", "VN", day)

    def test_a_day_takes_the_last_patch_in_force_on_it(self):
        self.assertEqual(self.on("2026-06-28"), "v1")

    def test_a_patch_is_in_force_from_its_own_day(self):
        self.assertEqual(self.on("2026-09-29"), "v2")

    def test_a_day_before_every_patch_has_none(self):
        self.assertIsNone(self.on("2024-01-01"))

    def test_a_patch_without_a_market_in_the_region_goes_by_when_it_took_effect(self):
        rows = [patch("2026-09-29", "v2", "2026-09-29", region="TH"), patch("2025-05-15", "v1", "2025-05-15")]
        rows[0]["effectiveAt"] = "2026-10-02T08:00:00Z"

        self.assertEqual(self.on("2026-10-01", rows), "v1")
        self.assertEqual(self.on("2026-10-02", rows), "v2")


class SpellsAtTest(unittest.TestCase):
    def test_no_patch_keeps_every_spell(self):
        self.assertIsNone(catalog.spells_at("https://wiki", "VN", "vi-VN", None))

    def test_the_spells_are_those_the_wiki_lists_at_the_patch(self):
        asked = []

        def rows(base, kind, scope, tag=""):
            asked.append((kind, scope))
            return [{"id": "flash"}, {"id": "purify"}]

        with mock.patch.object(catalog, "_rows", rows):
            self.assertEqual(catalog.spells_at("https://wiki", "VN", "vi-VN", "v1"), {"flash", "purify"})
        self.assertEqual(asked, [("spells", {"region": "VN", "locale": "vi-VN", "patchVariantId": "v1",
                                             "includeUnscoped": "true"})])


class RetiredItemsTest(unittest.TestCase):
    LISTS = {"v1": ["axe", "sword"], "v2": ["sword", "gem"], "v3": ["sword"]}

    def retired(self, known, asked=None):
        def rows(base, kind, scope, tag=""):
            if kind == "patches":
                return PATCHES
            if asked is not None:
                asked.append(scope["patchVariantId"])
            return [{"id": i} for i in self.LISTS[scope["patchVariantId"]]]

        with mock.patch.object(catalog, "_rows", rows):
            return [row["id"] for row in catalog.retired_items("https://wiki", "VN", "vi-VN", known)]

    def test_an_item_of_an_older_list_alone_is_retired(self):
        self.assertEqual(self.retired({"sword", "gem"}), ["axe"])

    def test_the_last_list_of_each_year_is_asked_for(self):
        asked = []

        self.retired({"sword"}, asked)

        self.assertEqual(sorted(asked), ["v1", "v3"])

    def test_no_wiki_gives_no_retired_items(self):
        with mock.patch.object(catalog, "_rows", side_effect=OSError("down")):
            self.assertEqual(catalog.retired_items("https://wiki", "VN", "vi-VN", set()), [])

if __name__ == "__main__":
    unittest.main()
