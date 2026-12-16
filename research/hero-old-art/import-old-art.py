"""Put the heroes' old art kept on Liquipedia into Media and onto each hero's History (ADR-044).

Reads old-art.json and the zip of images the owner collected from the "Old Arts" tab of each hero page on Liquipedia.
Each image's bytes must match the manifest. For every hero it uploads the images as Media assets credited to
Tencent Games, with the Liquipedia file page as source, and writes one NEW_LOOK moment per period: an undated moment
for art Liquipedia gives no date for, a dated one where it gives years (Arthur, Veera).

An image matched to one of the hero's skins carries its skin key, so the Wiki calls it by that skin's name in each
language; its label is then only a note such as the years. A dry run prints the skin's Vietnamese and English names from
the hero's published skins. A key the hero does not have is left out and the image keeps a plain label. A skin that is
no longer in the game is marked removed: it keeps Liquipedia's name and the moment's text says it is gone.

Nothing is written without --apply. A moment the hero already has (same kind, source page and date) is left alone, so
a run can be repeated. Uploads are checkpointed in .local-state/old-art.json and every write is appended to
.local-state/old-art.jsonl.

Against the local stack it signs in like the other research tools. Against a deployed stack (an https --backend) it
signs in as the wiki-importer service account with the secret in WIKI_IMPORTER_CLIENT_SECRET, which the person running
it sets in their own shell; the tool never prints or stores it. Uploads to object storage go only to loopback storage or
to a host given with --upload-host.
"""

import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import sys
import zipfile


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
STATE = HERE / ".local-state"
MANIFEST = HERE / "old-art.json"
MAX_IMAGE_BYTES = 20 * 1024 * 1024
SEMANTIC_TYPES = {"DEFAULT": "HERO_SPLASH", "SKIN": "HERO_SKIN_ART"}
LOCALES = ("vi-VN", "en-US")
OBSERVED_AT = "T00:00:00Z"


def module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    loaded = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(loaded)
    return loaded


def load_manifest(path=MANIFEST):
    manifest = json.loads(Path(path).read_text(encoding="utf-8"))
    if manifest.get("schemaVersion") != 1:
        raise ValueError("Unknown old-art manifest version.")
    seen = set()
    for hero in manifest["heroes"]:
        for moment in hero["moments"]:
            if (moment["happenedOn"] is None) != (moment["datePrecision"] is None):
                raise ValueError(f"{hero['hero']}: a date needs its precision and a precision its date.")
            if not 1 <= len(moment["images"]) <= 8:
                raise ValueError(f"{hero['hero']}: a moment holds 1 to 8 images.")
            for image in moment["images"]:
                if image["file"] in seen:
                    raise ValueError("Image listed twice: " + image["file"])
                seen.add(image["file"])
                if image["kind"] not in SEMANTIC_TYPES:
                    raise ValueError("Bad kind: " + image["file"])
                # A picture names its skin, or else says what it shows; the plain label stands in for a skin not found.
                shown = image["plainLabel"] if image.get("skinKey") else image.get("label")
                if not shown or len(shown) > 80 or len(image.get("label") or "") > 80:
                    raise ValueError("Bad label: " + image["file"])
                if image.get("removed") and (image["kind"] != "SKIN" or image.get("skinKey")):
                    raise ValueError("Only a skin the hero no longer has is removed: " + image["file"])
    return manifest


def read_archive(zip_path, manifest, heroes=None):
    """The manifest's images from the zip, checked against their recorded hashes; nothing is extracted to disk."""
    root = manifest["archiveRoot"].strip("/")
    images = {}
    with zipfile.ZipFile(zip_path) as archive:
        members = {info.filename: info for info in archive.infolist()}
        for hero in manifest["heroes"]:
            if heroes and hero["hero"] not in heroes:
                continue
            for moment in hero["moments"]:
                for image in moment["images"]:
                    info = members.get(f"{root}/{image['file']}")
                    if info is None:
                        raise ValueError("Missing from the zip: " + image["file"])
                    if info.file_size > MAX_IMAGE_BYTES:
                        raise ValueError("Image too large: " + image["file"])
                    data = archive.read(info)
                    if hashlib.sha256(data).hexdigest() != image["sha256"]:
                        raise ValueError("Bytes differ from the manifest: " + image["file"])
                    if not data.startswith(b"\xff\xd8\xff"):
                        raise ValueError("Not a JPEG image: " + image["file"])
                    images[image["file"]] = data
    return images


def joined(names, last):
    return names[0] if len(names) == 1 else ", ".join(names[:-1]) + f" {last} " + names[-1]


def moment_texts(moment):
    """The moment's title and body in Vietnamese and English, by what its pictures show.

    Redrawn art is "before the redraw"; a skin no longer in the game is named and said to be gone, not redrawn.
    """
    if moment["happenedOn"]:
        return [
            {"locale": "vi-VN", "title": "Vẽ lại ảnh mặc định", "body": "Ảnh mặc định dùng tới lần vẽ lại này."},
            {"locale": "en-US", "title": "Default art redrawn", "body": "The default art used until this redraw."},
        ]
    redrawn = {image["kind"] for image in moment["images"] if not image.get("removed")}
    gone = [image["label"] for image in moment["images"] if image.get("removed")]
    if redrawn == {"DEFAULT"}:
        vi, en = "Ảnh mặc định của tướng trước lần vẽ lại", "The hero's default art before it was redrawn"
    elif redrawn == {"SKIN"}:
        vi, en = "Ảnh trang phục trước lần vẽ lại", "Skin art before it was redrawn"
    elif redrawn:
        vi, en = ("Ảnh mặc định và trang phục của tướng trước lần vẽ lại",
                  "The hero's default and skin art before they were redrawn")
    else:
        vi = en = ""
    sentences_vi, sentences_en = ([vi], [en]) if redrawn else ([], [])
    if gone:
        plural = len(gone) > 1
        sentences_vi.append(f"Trang phục {joined(gone, 'và')} nay đã bị bỏ khỏi game")
        sentences_en.append(f"The {joined(gone, 'and')} skin{'s have' if plural else ' has'} since been removed "
                            "from the game")
    titles = (("Ảnh cũ trước khi vẽ lại", "Art before the redraw") if redrawn
              else ("Trang phục đã bỏ", "Removed skin" + ("s" if len(gone) > 1 else "")))
    return [
        {"locale": "vi-VN", "title": titles[0], "body": ". ".join(sentences_vi) + "."},
        {"locale": "en-US", "title": titles[1], "body": ". ".join(sentences_en) + "."},
    ]


def media_source(image, manifest):
    """The credit Media keeps with the picture: Tencent Games owns it, the Liquipedia file page is where it came from."""
    return {
        "type": "COMMUNITY",
        "label": "Liquipedia",
        "url": image["filePage"],
        "observedAt": manifest["collectedOn"] + OBSERVED_AT,
        "ownerName": "Tencent Games",
        "note": f"Liquipedia, thẻ Old Arts: \"{image['liquipediaLabel']}\". {manifest['licence']}"[:2000],
    }


def same_moment(entry, hero, moment):
    return (entry["kind"] == "NEW_LOOK" and entry.get("sourceUrl") == hero["page"]
            and entry.get("happenedOn") == moment["happenedOn"])


def image_body(image, asset_id, skin_keys):
    """The picture as the moment stores it: its skin and a note when the hero has that skin, else a plain label."""
    key = image.get("skinKey")
    if key and key in skin_keys:
        return {"assetId": asset_id, "label": image.get("label"), "skinKey": key}
    return {"assetId": asset_id, "label": image["plainLabel"] if key else image["label"]}


def entry_body(hero, moment, asset_ids, skin_keys=frozenset()):
    return {
        "kind": "NEW_LOOK",
        "happenedOn": moment["happenedOn"],
        "datePrecision": moment["datePrecision"],
        "sourceUrl": hero["page"],
        "texts": moment_texts(moment),
        "images": [image_body(image, asset_ids[image["file"]], skin_keys) for image in moment["images"]],
    }


def hero_skins(api, hero_id):
    """The hero's skins by key, each with its name per locale (None where only a fallback language has one).

    Read from the skins section of the hero's newest published revision, or its newest revision when none is published;
    this also holds the hero's own appearance, which the public skin catalog leaves out.
    """
    revisions = [item for item in api.call(f"/admin/heroes/{hero_id}")["revisions"]
                 if (item.get("sections") or {}).get("SKINS")]
    if not revisions:
        return {}
    published = [item for item in revisions if item["state"] == "PUBLISHED"]
    newest = max(published or revisions, key=lambda item: (item.get("publicationSequence") or 0, item["revisionNo"]))
    skins = {}
    for locale in LOCALES:
        page = api.call(f"/hero-skins-revisions/{newest['sections']['SKINS']}?locale={locale}")
        for skin in page["content"]["skins"]:
            names = skins.setdefault(skin["skinKey"], {})
            names[locale] = None if skin.get("fallbackApplied") else skin["name"]
    return skins


def names_text(names):
    vi, en = names.get("vi-VN"), names.get("en-US")
    return f"{vi or '?'} / {en or 'chưa có tên tiếng Anh'}"


def image_line(hero, image, skins):
    """One picture in a dry run: what the Wiki will call it."""
    key = image.get("skinKey")
    if key:
        base = key == f"{hero['hero']}-mac-dinh-1"
        if key not in skins:
            return f"{image['plainLabel']} (không thấy trang phục {key}, giữ chú thích thường)"
        name = "Mặc định / Default" if base else names_text(skins[key])
        return f"{image['liquipediaLabel']} → {name}" + (f" · {image['label']}" if image.get("label") else "")
    if image.get("removed"):
        return f"{image['label']} (trang phục đã bỏ)"
    return f"{image['label']} (chưa tìm được trang phục)"


class MediaUploader:
    """Uploads image bytes as Media assets once per content hash, resuming an upload a stopped run left half done.

    Not tied to heroes: the old team logos can go through it with their own semantic type and credit.
    """

    def __init__(self, api, state_path, backend, upload, allowed_hosts=()):
        self.api, self.state_path, self.upload_ticket = api, Path(state_path), upload
        self.allowed_hosts = tuple(allowed_hosts)
        self.state = (json.loads(self.state_path.read_text(encoding="utf-8")) if self.state_path.exists()
                      else {"schemaVersion": 1, "assets": {}})
        if self.state.setdefault("backend", backend) != backend:
            raise ValueError("The checkpoint belongs to another backend.")
        self.uploaded = self.reused = 0

    def checkpoint(self):
        self.state_path.parent.mkdir(parents=True, exist_ok=True)
        self.state_path.write_text(json.dumps(self.state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    def upload(self, file_name, data, content_type, semantic_type, source):
        digest = hashlib.sha256(data).hexdigest()
        entry = self.state["assets"].get(digest)
        if entry and entry.get("complete"):
            self.reused += 1
            return entry["assetId"]
        if not entry:
            asset = self.api.call("/admin/media/assets", "POST", {"semanticType": semantic_type, "source": source})
            entry = self.state["assets"][digest] = {"assetId": asset["id"], "file": file_name, "complete": False}
            self.checkpoint()
        if entry.get("uploadId"):
            try:
                if self.api.call(f"/admin/media/uploads/{entry['uploadId']}/complete", "POST")["current"]:
                    return self.finish(entry)
            except RuntimeError:
                pass
        ticket = self.api.call(f"/admin/media/assets/{entry['assetId']}/version-uploads", "POST", {
            "fileName": file_name, "contentType": content_type, "sizeBytes": len(data), "source": source})
        entry["uploadId"] = ticket["uploadId"]
        self.checkpoint()
        self.upload_ticket(ticket, data, self.allowed_hosts)
        if not self.api.call(f"/admin/media/uploads/{ticket['uploadId']}/complete", "POST")["current"]:
            raise RuntimeError("The upload did not become the asset's current version: " + file_name)
        self.uploaded += 1
        return self.finish(entry)

    def finish(self, entry):
        entry["complete"] = True
        self.checkpoint()
        return entry["assetId"]


def plan(manifest, hero_ids, histories, heroes=None):
    """What a run would do: the moments to write, the ones already there, and heroes the catalog does not have."""
    work = {"write": [], "kept": [], "missingHeroes": []}
    for hero in manifest["heroes"]:
        if heroes and hero["hero"] not in heroes:
            continue
        if hero["hero"] not in hero_ids:
            work["missingHeroes"].append(hero["hero"])
            continue
        for moment in hero["moments"]:
            had = any(same_moment(entry, hero, moment) for entry in histories.get(hero["hero"], []))
            work["kept" if had else "write"].append((hero, moment))
    return work


def ledger(entry, path=STATE / "old-art.jsonl"):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8") as file:
        file.write(json.dumps(entry, ensure_ascii=False) + "\n")


def all_heroes(api):
    rows, page = [], 0
    while True:
        result = api.call(f"/admin/heroes?page={page}&size=100")
        rows.extend(result["items"])
        if len(rows) >= result["totalElements"] or not result["items"]:
            return {row["code"]: row["id"] for row in rows}
        page += 1


def run(api, manifest, images, args, uploader, write_ledger=ledger, out=print):
    hero_ids = all_heroes(api)
    wanted = [hero for hero in manifest["heroes"] if not args.hero or hero["hero"] in args.hero]
    histories = {hero["hero"]: api.call(f"/admin/heroes/{hero_ids[hero['hero']]}/history")["items"]
                 for hero in wanted if hero["hero"] in hero_ids}
    work = plan(manifest, hero_ids, histories, args.hero)
    out(json.dumps({"heroes": len(wanted), "moments": len(work["write"]) + len(work["kept"]),
                    "toWrite": len(work["write"]), "alreadyThere": len(work["kept"]),
                    "images": sum(len(moment["images"]) for _, moment in work["write"]),
                    "missingHeroes": work["missingHeroes"]}, ensure_ascii=False))
    if work["missingHeroes"]:
        raise SystemExit("These heroes are not in the catalog: " + ", ".join(work["missingHeroes"]))
    names = {}
    for hero, moment in work["write"]:
        if hero["hero"] not in names and any(image.get("skinKey")
                                             for image in moment["images"]):
            names[hero["hero"]] = hero_skins(api, hero_ids[hero["hero"]])
    if not args.apply:
        for hero, moment in work["write"]:
            skins = names.get(hero["hero"], {})
            out(f"{hero['hero']}: {moment['happenedOn'] or 'chưa rõ ngày'}, "
                + "; ".join(image_line(hero, image, skins) for image in moment["images"]))
        return work
    for hero, moment in work["write"]:
        asset_ids = {}
        for image in moment["images"]:
            asset_ids[image["file"]] = uploader.upload(Path(image["file"]).name, images[image["file"]], "image/jpeg",
                                                       SEMANTIC_TYPES[image["kind"]], media_source(image, manifest))
        created = api.call(f"/admin/heroes/{hero_ids[hero['hero']]}/history", "POST",
                           entry_body(hero, moment, asset_ids, names.get(hero["hero"], {})))
        write_ledger({"hero": hero["hero"], "entryId": created["id"], "happenedOn": moment["happenedOn"],
                      "assets": list(asset_ids.values())})
        out(f"{hero['hero']}: moment {created['id']} ({len(asset_ids)} images)")
    out(json.dumps({"uploaded": uploader.uploaded, "reused": uploader.reused, "written": len(work["write"])}))
    return work


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--zip", required=True, type=Path, help="anh-tuong-cu-liquipedia.zip")
    parser.add_argument("--apply", action="store_true", help="Upload the images and write the moments.")
    parser.add_argument("--hero", action="append", default=[], help="Only this hero code; repeat for more.")
    parser.add_argument("--backend", default="http://localhost:8080")
    parser.add_argument("--keycloak", default="http://localhost:8081")
    images_helpers = module("old_art_image_helpers", ROOT / "research/character-images/import-images.py")
    images_helpers.add_upload_host_argument(parser)
    args = parser.parse_args()

    manifest = load_manifest()
    images = read_archive(args.zip, manifest, args.hero)
    print(f"Zip checked: {len(images)} images match the manifest.")
    api = module("old_art_api", ROOT / "research/warehouse/correct-enchantments.py").load_api(args.backend,
                                                                                            args.keycloak)
    uploader = MediaUploader(api, STATE / "old-art.json", args.backend, images_helpers.upload_ticket, args.upload_host)
    run(api, manifest, images, args, uploader)
    return 0


if __name__ == "__main__":
    sys.exit(main())
