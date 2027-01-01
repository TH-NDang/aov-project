import os
import tempfile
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
            return [{"id": "flash"}, {"id": "purify"}] if kind == "spells" else []

        with mock.patch.object(catalog, "_rows", rows):
            self.assertEqual(catalog.spells_at("https://wiki", "VN", "vi-VN", "v1"), {"flash", "purify"})
        self.assertEqual(asked[0], ("spells", {"region": "VN", "locale": "vi-VN", "patchVariantId": "v1",
                                               "includeUnscoped": "true"}))

    def test_a_spell_taken_out_on_an_unknown_day_may_be_of_any_patch(self):
        lists = {"spells": [{"id": "flash"}], "spells/archived": [{"id": "disrupt"}]}

        with mock.patch.object(catalog, "_rows", lambda base, kind, scope, tag="": lists[kind]):
            self.assertEqual(catalog.spells_at("https://wiki", "VN", "vi-VN", "v1"), {"flash", "disrupt"})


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
            return [row["id"] for row in catalog.retired("https://wiki", "items", "VN", "vi-VN", known)]

    def test_an_item_of_an_older_list_alone_is_retired(self):
        self.assertEqual(self.retired({"sword", "gem"}), ["axe"])

    def test_the_last_list_of_each_year_is_asked_for(self):
        asked = []

        self.retired({"sword"}, asked)

        self.assertEqual(sorted(asked), ["v1", "v3"])

    def test_a_spell_of_the_archive_alone_is_retired(self):
        lists = {"patches": PATCHES, "spells": [{"id": "flash"}], "spells/archived": [{"id": "disrupt"}]}

        with mock.patch.object(catalog, "_rows", lambda base, kind, scope, tag="": lists[kind]):
            gone = catalog.retired("https://wiki", "spells", "VN", "vi-VN", {"flash"})

        self.assertEqual([row["id"] for row in gone], ["disrupt"])

    def test_no_wiki_gives_no_retired_items(self):
        with mock.patch.object(catalog, "_rows", side_effect=OSError("down")):
            self.assertEqual(catalog.retired("https://wiki", "items", "VN", "vi-VN", set()), [])


class ThingsTest(unittest.TestCase):
    def things(self, **scope):
        """The emblems of a Wiki that has one today and had another at its first patch."""
        def rows(base, kind, asked, tag=""):
            if kind == "patches":
                return PATCHES
            if kind != "enchantments":
                return []
            codes = ["reborn", "blessing"] if asked.get("patchVariantId") == "v1" else ["reborn"]
            return [{"id": code, "code": code, "name": code, "content": {"tier": 3, "iconAssetId": "a"},
                     "media": {"a": {"currentVersion": {"url": f"https://wiki/{code}.png"}}}} for code in codes]

        with mock.patch.object(catalog, "_rows", rows), mock.patch.object(catalog, "old_icons", lambda base: {}):
            return {t["id"]: t for t in catalog.things("https://wiki", "VN", "vi-VN", **scope)}

    def test_an_emblem_the_game_has_taken_out_is_kept_and_marked(self):
        emblems = self.things()

        self.assertEqual({i: t["retired"] for i, t in emblems.items()}, {"reborn": False, "blessing": True})

    def test_the_emblems_of_one_patch_have_no_others(self):
        self.assertEqual(list(self.things(patch="v3")), ["reborn"])

    def test_the_kept_pictures_of_a_thing_come_from_the_folder_of_its_id(self):
        with tempfile.TemporaryDirectory() as folder:
            os.makedirs(os.path.join(folder, "reborn"))
            for name in ("b.png", "a.png", "note.txt"):
                open(os.path.join(folder, "reborn", name), "w").close()

            self.assertEqual([os.path.basename(f) for f in catalog.kept_looks(folder, "reborn")], ["a.png", "b.png"])
            self.assertEqual(catalog.kept_looks(folder, "blessing"), [])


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
