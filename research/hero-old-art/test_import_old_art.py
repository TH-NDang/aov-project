import hashlib
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import types
import unittest
import zipfile


HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("import_old_art", HERE / "import-old-art.py")
old_art = importlib.util.module_from_spec(spec)
spec.loader.exec_module(old_art)

JPEG = b"\xff\xd8\xff\xe0" + b"old art"


def image(file, kind="DEFAULT", label="Mặc định", data=JPEG, **skin):
    return {"file": file, "sha256": hashlib.sha256(data).hexdigest(), "sizeBytes": len(data), "kind": kind,
            "label": label, "liquipediaLabel": "Old Default", "filePage": "https://liquipedia.net/honorofkings/File:x",
            **skin}


def manifest(*heroes):
    return {"schemaVersion": 1, "collectedOn": "2026-12-16", "archiveRoot": "root", "licence": "© Tencent Games",
            "heroes": list(heroes)}


def hero(code, *moments):
    return {"hero": code, "name": code.title(), "page": f"https://liquipedia.net/honorofkings/{code}",
            "moments": list(moments)}


def moment(*images, on=None, precision=None):
    return {"happenedOn": on, "datePrecision": precision, "images": list(images)}


def archive(files):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as zipped:
        for name, data in files.items():
            zipped.writestr(name, data)
    buffer.seek(0)
    return buffer


class FakeApi:
    def __init__(self, heroes, histories, skins=None):
        self.heroes, self.histories, self.calls, self.assets = heroes, histories, [], 0
        self.skins = skins or {}

    def call(self, path, method="GET", body=None):
        self.calls.append((method, path, body))
        if path.startswith("/admin/heroes/") and path.count("/") == 3:
            hero_id = path.split("/")[3]
            return {"id": hero_id, "revisions": [
                {"id": "r1", "state": "DRAFT", "revisionNo": 2, "sections": {"SKINS": "draft-" + hero_id}},
                {"id": "r0", "state": "PUBLISHED", "revisionNo": 1, "publicationSequence": 5,
                 "sections": {"SKINS": "skins-" + hero_id}}]}
        if path.startswith("/hero-skins-revisions/"):
            section, locale = path.split("/")[2].split("?locale=")
            if not section.startswith("skins-"):
                raise AssertionError("Read a draft's skins: " + section)
            rows = self.skins.get(section.removeprefix("skins-"), {})
            return {"content": {"skins": [{"skinKey": key, "name": names.get(locale) or names["vi-VN"],
                                           "fallbackApplied": locale not in names} for key, names in rows.items()]}}
        if path.startswith("/admin/heroes?"):
            return {"items": [{"code": code, "id": hero_id} for code, hero_id in self.heroes.items()],
                    "totalElements": len(self.heroes)}
        if method == "GET" and path.endswith("/history"):
            return {"items": self.histories.get(path.split("/")[3], [])}
        if path == "/admin/media/assets":
            self.assets += 1
            return {"id": f"asset-{self.assets}"}
        if path.endswith("/version-uploads"):
            return {"uploadId": "upload-" + path.split("/")[4], "uploadUrl": "http://localhost:9000/x", "method": "PUT",
                    "headers": {}}
        if path.endswith("/complete"):
            return {"current": True}
        if method == "POST" and path.endswith("/history"):
            return {"id": "entry-" + str(len(self.calls))}
        raise AssertionError(path)


class ManifestTest(unittest.TestCase):
    def test_the_committed_manifest_holds_the_37_images_of_29_heroes(self):
        loaded = old_art.load_manifest()
        images = [item for hero in loaded["heroes"] for moment in hero["moments"] for item in moment["images"]]
        self.assertEqual(len(loaded["heroes"]), 29)
        self.assertEqual(len(images), 37)
        self.assertEqual(len({item["sha256"] for item in images}), 37)
        dated = {hero["hero"]: [moment["happenedOn"] for moment in hero["moments"]] for hero in loaded["heroes"]
                 if any(moment["happenedOn"] for moment in hero["moments"])}
        self.assertEqual(dated, {"arthur": ["2018-01-01", "2022-01-01"], "veera": ["2019-01-01", "2022-01-01"]})
        self.assertEqual(sum(1 for item in images if item.get("skinKey")), 31)
        self.assertEqual(sorted(item["label"] for item in images if item.get("removed")),
                         ["Bodhi", "Chief Knight", "Demonic", "Nightmare", "Real Steel", "Sentinel"])

    def test_a_date_without_precision_is_refused(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "m.json"
            path.write_text(json.dumps(manifest(hero("airi", moment(image("Airi/a.jpg"), on="2018-01-01")))))
            with self.assertRaisesRegex(ValueError, "precision"):
                old_art.load_manifest(path)


class ArchiveTest(unittest.TestCase):
    def test_images_are_read_only_when_their_bytes_match(self):
        listed = manifest(hero("airi", moment(image("Airi/a.jpg"))))
        self.assertEqual(old_art.read_archive(archive({"root/Airi/a.jpg": JPEG}), listed), {"Airi/a.jpg": JPEG})
        with self.assertRaisesRegex(ValueError, "differ"):
            old_art.read_archive(archive({"root/Airi/a.jpg": JPEG + b"!"}), listed)
        with self.assertRaisesRegex(ValueError, "Missing"):
            old_art.read_archive(archive({"elsewhere/a.jpg": JPEG}), listed)


class EntryTest(unittest.TestCase):
    def test_an_undated_old_look_tells_what_its_pictures_show_and_credits_tencent(self):
        skins = moment(image("Nakroth/a.jpg"), image("Nakroth/b.jpg", "SKIN", "Nightmare"))
        body = old_art.entry_body(hero("nakroth", skins), skins, {"Nakroth/a.jpg": "a1", "Nakroth/b.jpg": "a2"})
        self.assertEqual(body["kind"], "NEW_LOOK")
        self.assertIsNone(body["happenedOn"])
        self.assertIsNone(body["datePrecision"])
        self.assertEqual(body["sourceUrl"], "https://liquipedia.net/honorofkings/nakroth")
        self.assertEqual(body["texts"][0]["body"], "Ảnh mặc định và trang phục của tướng trước lần vẽ lại.")
        self.assertEqual(body["images"], [{"assetId": "a1", "label": "Mặc định"}, {"assetId": "a2", "label": "Nightmare"}])
        source = old_art.media_source(skins["images"][1], manifest())
        self.assertEqual((source["ownerName"], source["label"], source["type"]), ("Tencent Games", "Liquipedia", "COMMUNITY"))
        self.assertEqual(source["observedAt"], "2026-12-16T00:00:00Z")

    def test_a_picture_names_its_skin_when_the_hero_has_it_and_keeps_a_plain_label_otherwise(self):
        old = moment(image("Arthur/a.jpg", label="2017–2018", skinKey="arthur-mac-dinh-1",
                           plainLabel="Mặc định 2017–2018"),
                     image("Arthur/b.jpg", "SKIN", None, skinKey="arthur-gone-1", plainLabel="Gone"),
                     image("Arthur/c.jpg", "SKIN", "Old Guard", removed=True))
        body = old_art.entry_body(hero("arthur", old), old, {"Arthur/a.jpg": "a1", "Arthur/b.jpg": "a2",
                                                             "Arthur/c.jpg": "a3"}, {"arthur-mac-dinh-1": {}})
        self.assertEqual(body["images"], [
            {"assetId": "a1", "label": "2017–2018", "skinKey": "arthur-mac-dinh-1"},
            {"assetId": "a2", "label": "Gone"},
            {"assetId": "a3", "label": "Old Guard"},
        ])

    def test_a_skin_no_longer_in_the_game_is_named_as_gone_rather_than_redrawn(self):
        mixed = moment(image("Nakroth/a.jpg"), image("Nakroth/b.jpg", "SKIN", "Nightmare", removed=True),
                       image("Nakroth/c.jpg", "SKIN", "Demonic", removed=True))
        self.assertEqual([(text["title"], text["body"]) for text in old_art.moment_texts(mixed)], [
            ("Ảnh cũ trước khi vẽ lại",
             "Ảnh mặc định của tướng trước lần vẽ lại. Trang phục Nightmare và Demonic nay đã bị bỏ khỏi game."),
            ("Art before the redraw", "The hero's default art before it was redrawn. "
                                      "The Nightmare and Demonic skins have since been removed from the game."),
        ])
        alone = moment(image("Thane/a.jpg", "SKIN", "Chief Knight", removed=True))
        self.assertEqual([(text["title"], text["body"]) for text in old_art.moment_texts(alone)], [
            ("Trang phục đã bỏ", "Trang phục Chief Knight nay đã bị bỏ khỏi game."),
            ("Removed skin", "The Chief Knight skin has since been removed from the game."),
        ])
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "m.json"
            path.write_text(json.dumps(manifest(hero("airi", moment(image("Airi/a.jpg", removed=True))))))
            with self.assertRaisesRegex(ValueError, "removed"):
                old_art.load_manifest(path)

    def test_a_dated_redraw_keeps_its_year(self):
        redraw = moment(image("Arthur/a.jpg", label="Mặc định 2017–2018"), on="2018-01-01", precision="YEAR")
        body = old_art.entry_body(hero("arthur", redraw), redraw, {"Arthur/a.jpg": "a1"})
        self.assertEqual((body["happenedOn"], body["datePrecision"]), ("2018-01-01", "YEAR"))
        self.assertEqual(body["texts"][1]["title"], "Default art redrawn")


class RunTest(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        twice = image("Zuka/b.jpg", "SKIN", "Bodhi", JPEG + b"b")
        self.manifest = manifest(hero("airi", moment(image("Airi/a.jpg"))), hero("zuka", moment(twice)))
        self.images = {"Airi/a.jpg": JPEG, "Zuka/b.jpg": JPEG + b"b"}

    def uploader(self, api, uploads):
        return old_art.MediaUploader(api, Path(self.folder.name) / "state.json", "http://localhost:8080",
                                     lambda ticket, data, hosts: uploads.append((ticket["uploadUrl"], data)))

    def test_a_dry_run_writes_nothing(self):
        api = FakeApi({"airi": "h1", "zuka": "h2"}, {})
        args = types.SimpleNamespace(apply=False, hero=[])
        work = old_art.run(api, self.manifest, self.images, args, self.uploader(api, []), lambda entry: None,
                           lambda line: None)
        self.assertEqual(len(work["write"]), 2)
        self.assertTrue(all(method == "GET" for method, _, _ in api.calls))

    def test_a_moment_the_hero_already_has_is_left_alone_and_the_rest_is_uploaded_once(self):
        had = [{"kind": "NEW_LOOK", "sourceUrl": "https://liquipedia.net/honorofkings/airi", "happenedOn": None}]
        api, uploads, written = FakeApi({"airi": "h1", "zuka": "h2"}, {"h1": had}), [], []
        args = types.SimpleNamespace(apply=True, hero=[])
        old_art.run(api, self.manifest, self.images, args, self.uploader(api, uploads), written.append,
                    lambda line: None)
        self.assertEqual([data for _, data in uploads], [JPEG + b"b"])
        posted = [body for method, path, body in api.calls if method == "POST" and path.endswith("/history")]
        self.assertEqual(len(posted), 1)
        self.assertEqual(posted[0]["images"], [{"assetId": "asset-1", "label": "Bodhi"}])
        self.assertEqual(written[0]["hero"], "zuka")

        again = FakeApi({"airi": "h1", "zuka": "h2"}, {})
        uploader = self.uploader(again, uploads)
        old_art.run(again, self.manifest, self.images, args, uploader, written.append, lambda line: None)
        self.assertEqual(uploader.reused, 1)
        self.assertEqual(len(uploads), 2)

    def test_a_dry_run_names_each_skin_in_both_languages_from_the_published_skins(self):
        listed = manifest(hero("lauriel", moment(
            image("Lauriel/a.jpg", skinKey="lauriel-mac-dinh-1", label=None, plainLabel="Mặc định"),
            image("Lauriel/b.jpg", "SKIN", None, JPEG + b"b", skinKey="lauriel-doa-lac-thien-su-1",
                  plainLabel="Black Wing"),
            image("Lauriel/c.jpg", "SKIN", "Phoenix", JPEG + b"c", removed=True))))
        skins = {"h1": {"lauriel-mac-dinh-1": {"vi-VN": "Lauriel"},
                        "lauriel-doa-lac-thien-su-1": {"vi-VN": "Đọa Lạc Thiên Sứ", "en-US": "Blackwing"}}}
        api, lines = FakeApi({"lauriel": "h1"}, {}, skins), []
        old_art.run(api, listed, {}, types.SimpleNamespace(apply=False, hero=[]), self.uploader(api, []),
                    lambda entry: None, lines.append)
        self.assertEqual(lines[-1], "lauriel: chưa rõ ngày, Old Default → Mặc định / Default; "
                         "Old Default → Đọa Lạc Thiên Sứ / Blackwing; "
                         "Phoenix (trang phục đã bỏ)")

    def test_a_hero_missing_from_the_catalog_stops_the_run(self):
        api = FakeApi({"airi": "h1"}, {})
        args = types.SimpleNamespace(apply=True, hero=[])
        with self.assertRaises(SystemExit):
            old_art.run(api, self.manifest, self.images, args, self.uploader(api, []), lambda entry: None,
                        lambda line: None)


if __name__ == "__main__":
    unittest.main()
