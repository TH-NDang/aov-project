"""The catalogue of a game read from the public Wiki API, with icons cached on disk."""

from __future__ import annotations

import datetime
import hashlib
import json
import os
import urllib.error
import urllib.parse
import urllib.request

import paths

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = paths.CACHE
PAGE = 100
# Where the heroes' history is read (their former names and old pictures), when the catalogue's own Wiki has none of
# it, as the laptop's copy: the public site.
HISTORY = os.environ.get("AOV_WIKI_HISTORY")
# Pictures of heroes kept beside the catalogue, one folder a hero id: old looks the owner named from draft screens.
FACES = os.path.join(paths.DATA, "faces", "known")
CIRCLES = os.path.join(paths.DATA, "emblems", "known")
PANEL_HEADS = os.path.join(paths.DATA, "panel-heads", "known")


def _get(base: str, path: str, params: dict, tag: str = "") -> dict | list:
    """A JSON answer, kept on disk; a tag in the cache key (such as the day) reads it again once the tag changes."""
    query = urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
    url = f"{base}{path}?{query}"
    key = hashlib.sha1((url + tag).encode()).hexdigest()
    file = os.path.join(CACHE, "api", key + ".json")
    if os.path.exists(file):
        with open(file, encoding="utf-8") as handle:
            return json.load(handle)
    request = urllib.request.Request(url, headers={"User-Agent": "aov-video-recorder/0"})
    with urllib.request.urlopen(request, timeout=30) as answer:
        data = json.loads(answer.read())
    os.makedirs(os.path.dirname(file), exist_ok=True)
    with open(file, "w", encoding="utf-8") as handle:
        json.dump(data, handle)
    return data


def arcana(base: str, region: str, locale: str) -> list[dict]:
    """The arcana as the Wiki has them today: {id, name, tier, color}. The answers kept on disk for the catalogue are
    never read again, and may predate arcana added to the warehouse since."""
    rows = _rows(base, "arcana", {"region": region, "locale": locale}, datetime.date.today().isoformat())
    return [{"id": r["id"], "name": _name(r), "tier": (r.get("content") or {}).get("tier"),
             "color": (r.get("content") or {}).get("color")} for r in rows]


def patch_on(base: str, region: str, day: str, locale: str = "vi-VN") -> str | None:
    """The variant of the patch in force in a region on a day (yyyy-mm-dd): the last one that took effect there on or
    before that day; None before the first the Wiki knows. The patch list is read again each day."""
    rows = _rows(base, "patches", {"region": region, "locale": locale}, datetime.date.today().isoformat())
    best = None
    for row in rows:
        market = next((m for m in row.get("markets") or [] if m.get("region") == region), None)
        on = (market or {}).get("effectiveOn") or (row.get("effectiveAt") or "")[:10]
        if on and on <= day and (best is None or on > best[0]):
            best = (on, row.get("variantId"))
    return best[1] if best else None


# The spells the game has taken out on a day the Wiki does not know: no patch lists them, though broadcasts of 2021 show
# one of them (Disrupt, against towers), which was read as another spell.
SPELL_ARCHIVE = "spells/archived"


def spells_at(base: str, region: str, locale: str, variant: str | None) -> set[str] | None:
    """The ids of the spells the Wiki has at that patch variant, with those of its archive; None (every spell) when no
    variant is known."""
    if not variant:
        return None
    scope, today = {"region": region, "locale": locale}, datetime.date.today().isoformat()
    rows = _rows(base, "spells", dict(scope, patchVariantId=variant, includeUnscoped="true"), today)
    return {r["id"] for r in rows + _rows(base, SPELL_ARCHIVE, scope, today)}


def _asset_url(asset) -> str | None:
    if not isinstance(asset, dict):
        return None
    return (asset.get("currentVersion") or {}).get("url")


def _rows(base, kind, scope, tag: str = ""):
    rows = []
    for page in range(50):
        params = dict(scope, page=page, size=60 if kind == "skins" else PAGE)
        if kind == "heroes":
            params["playable"] = "true"
        data = _get(base, f"/api/wiki/v1/{kind}", params, tag)
        block = data["page"] if kind in ("heroes", "skins") else data
        rows += block["items"]
        if not block["items"] or len(rows) >= block.get("totalElements", 0):
            break
    return rows


def _name(row):
    if row.get("name"):
        return row["name"]
    text = (row.get("content") or {}).get("translations") or []
    return text[0]["name"] if text and text[0].get("name") else row.get("code")


def history(base: str, hero_id: str, locale: str) -> list[dict]:
    """The published moments of a hero's history, read again each day; none for a hero not published or when the
    Wiki cannot be reached."""
    try:
        return _get(HISTORY or base, f"/api/wiki/v1/heroes/{hero_id}/history", {"locale": locale},
                    datetime.date.today().isoformat())["items"]
    except urllib.error.HTTPError as error:
        if error.code != 404:
            print("hero history not read:", hero_id, error.code)
        return []
    except (urllib.error.URLError, OSError) as error:
        print("hero history not read:", hero_id, repr(error)[:120])
        return []


def old_looks(base: str, hero_id: str, locale: str) -> tuple[list[str], list[str]]:
    """A hero's former names (renamed, or the hero it replaced) and the addresses of its old heads: the pictures of
    its history, and those named by the owner in FACES."""
    former, heads = [], []
    for entry in history(base, hero_id, locale):
        if entry.get("kind") in ("RENAMED", "REPLACED") and entry.get("formerName"):
            former.append(entry["formerName"])
        for image in entry.get("images") or []:
            asset = image.get("asset") or {}
            if asset.get("semanticType") == "HERO_HEAD" and _asset_url(asset):
                heads.append(_asset_url(asset))
    folder = os.path.join(FACES, hero_id)
    if os.path.isdir(folder):
        heads += [os.path.join(folder, n) for n in sorted(os.listdir(folder)) if n.lower().endswith(".png")]
    return former, heads


def old_icons(base: str) -> dict[str, list[str]]:
    """The addresses of the icons items had before the game drew them anew, by item id, read again each day; none when
    the Wiki does not know any or cannot be reached."""
    try:
        rows = _get(base, "/api/wiki/v1/items/old-icons", {}, datetime.date.today().isoformat())["items"]
    except (urllib.error.URLError, OSError) as error:
        print("old item icons not read:", repr(error)[:120])
        return {}
    return {row["itemId"]: [url for url in map(_asset_url, row.get("images") or []) if url] for row in rows}


def kept_looks(known: str, thing_id: str) -> list[str]:
    """The pictures of a thing as broadcasts draw it, kept in a folder of its id where the catalogue's picture is too
    unlike them: emblems in a circle of their own colours (CIRCLES), heads of the observer panel (PANEL_HEADS)."""
    folder = os.path.join(known, thing_id)
    return [os.path.join(folder, n) for n in sorted(os.listdir(folder)) if n.endswith(".png")] \
        if os.path.isdir(folder) else []


def retired(base: str, plural: str, region: str, locale: str, known: set[str]) -> list[dict]:
    """The items, emblems or spells the game has taken out, as the Wiki's lists of older patches have them: of the
    oldest patch and of the last one of each year. Read again each day; none when the Wiki cannot be reached. The lists
    say what there was, not what a broadcast of that day can show: a date in them may be wrong, so none is left out
    because of them."""
    today = datetime.date.today().isoformat()
    try:
        patches = _rows(base, "patches", {"region": region, "locale": locale}, today)
        last: dict[str, tuple[str, str]] = {}
        for row in patches:
            market = next((m for m in row.get("markets") or [] if m.get("region") == region), None)
            on = (market or {}).get("effectiveOn") or (row.get("effectiveAt") or "")[:10]
            if on and row.get("variantId"):
                last[on[:4]] = max(last.get(on[:4], ("", "")), (on, row["variantId"]))
                last["first"] = min(last.get("first", ("9", "")), (on, row["variantId"]))
        found = {}
        for _, variant in sorted(set(last.values())):
            for row in _rows(base, plural, {"region": region, "locale": locale, "patchVariantId": variant,
                                            "includeUnscoped": "true"}, today):
                if row["id"] not in known:
                    found[row["id"]] = row
        if plural == "spells":
            found |= {row["id"]: row for row in _rows(base, SPELL_ARCHIVE, {"region": region, "locale": locale}, today)}
        return list(found.values())
    except (urllib.error.URLError, OSError) as error:
        print(f"retired {plural} not read:", repr(error)[:120])
        return []


def things(base: str, region: str, locale: str, season=None, patch=None, unscoped=True) -> list[dict]:
    """Everything of the catalogue the image reader looks for, as the community service builds it."""
    scope = {"region": region, "locale": locale, "seasonId": season, "patchVariantId": patch}
    if (season or patch) and unscoped:
        scope["includeUnscoped"] = "true"
    heroes = _rows(base, "heroes", scope)
    skins = _rows(base, "skins", {"region": region, "locale": locale})
    by_id = {h["id"]: h for h in heroes}
    by_code = {h["code"]: h for h in heroes}
    hero_skins: dict[str, list[str]] = {}
    for s in skins:
        hero = by_id.get(s.get("heroId")) or by_code.get(s.get("heroCode"))
        url = _asset_url(s.get("head"))
        if hero and url:
            hero_skins.setdefault(hero["id"], []).append(url)
    out = []
    for h in heroes:
        icon = _asset_url(h.get("head"))
        portrait = _asset_url(h.get("portrait"))
        icons = [icon, *dict.fromkeys(hero_skins.get(h["id"], []))] if icon else []
        if not icons and not portrait:
            continue
        former, old = old_looks(base, h["id"], locale)
        out.append({"kind": "hero", "id": h["id"], "name": _name(h), "code": h["code"], "icons": icons,
                    "portrait": portrait, "former": former, "old": old,
                    "panel": kept_looks(PANEL_HEADS, h["id"])})
    before = old_icons(base)
    for kind, plural in (("item", "items"), ("enchantment", "enchantments"), ("spell", "spells"), ("arcana", "arcana")):
        rows, gone = _rows(base, plural, scope), []
        if kind != "arcana" and not (season or patch):
            gone = retired(base, plural, region, locale, {r["id"] for r in rows})
        for n, row in enumerate(rows + gone):
            content = row.get("content") or {}
            asset = content.get("iconAssetId")
            icon = _asset_url((row.get("media") or {}).get(asset)) if asset else None
            entry = {"kind": kind, "id": row["id"], "name": _name(row), "code": row.get("code"),
                     "icons": [icon] if icon and kind != "arcana" else [], "portrait": None,
                     "tier": content.get("tier"), "branch": content.get("branchCode"), "color": content.get("color"),
                     "category": content.get("categoryCode"),
                     "stats": [v.get("key") for v in content.get("stats") or []] if kind == "arcana" else None,
                     "components": [c.get("itemId") for c in content.get("components") or []]}
            if kind == "item" and entry["icons"]:
                entry["icons"] += before.get(row["id"], [])
            if kind == "enchantment":
                entry["circles"], entry["retired"] = kept_looks(CIRCLES, row["id"]), n >= len(rows)
            if kind == "arcana" or entry["icons"]:
                out.append(entry)
    return out


def icon_fetch(url: str) -> bytes:
    """Icons by address, kept on disk: Wiki assets never change behind their address. A path on disk is read as it
    is."""
    if os.path.isabs(url) and os.path.exists(url):
        with open(url, "rb") as handle:
            return handle.read()
    key = hashlib.sha1(url.encode()).hexdigest()
    file = os.path.join(CACHE, "icons", key)
    if os.path.exists(file):
        with open(file, "rb") as handle:
            return handle.read()
    request = urllib.request.Request(url, headers={"User-Agent": "aov-video-recorder/0"})
    with urllib.request.urlopen(request, timeout=30) as answer:
        data = answer.read()
    os.makedirs(os.path.dirname(file), exist_ok=True)
    with open(file, "wb") as handle:
        handle.write(data)
    return data
