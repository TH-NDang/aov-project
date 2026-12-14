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
# A machine that cannot reach the Wiki (GitHub Actions) reads the catalogue that came with the games (exchange.py):
# an answer missing from the cache is an error at once instead of a request. The day of the heroes' history is the
# day that catalogue was read.
OFFLINE = bool(os.environ.get("AOV_WIKI_OFFLINE"))
DAY = os.environ.get("AOV_WIKI_DAY")
# Answers are kept for good; the machine that sends the catalogue sets this to read every answer afresh.
REFRESH = False
# Every cached answer and icon read since the start, as paths under the cache folder, for exchange.py to send.
TOUCHED: set[str] = set()


def _today() -> str:
    return DAY or datetime.date.today().isoformat()


def _get(base: str, path: str, params: dict, tag: str = "") -> dict | list:
    """A JSON answer, kept on disk; a tag in the cache key (such as the day) reads it again once the tag changes."""
    query = urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
    url = f"{base}{path}?{query}"
    key = hashlib.sha1((url + tag).encode()).hexdigest()
    file = os.path.join(CACHE, "api", key + ".json")
    TOUCHED.add(os.path.relpath(file, CACHE))
    if os.path.exists(file) and not REFRESH:
        with open(file, encoding="utf-8") as handle:
            return json.load(handle)
    if OFFLINE:
        raise urllib.error.URLError(f"{path} is not in the catalogue sent with the games")
    request = urllib.request.Request(url, headers={"User-Agent": "aov-video-recorder/0"})
    with urllib.request.urlopen(request, timeout=30) as answer:
        data = json.loads(answer.read())
    os.makedirs(os.path.dirname(file), exist_ok=True)
    with open(file, "w", encoding="utf-8") as handle:
        json.dump(data, handle)
    return data


def _asset_url(asset) -> str | None:
    if not isinstance(asset, dict):
        return None
    return (asset.get("currentVersion") or {}).get("url")


def _rows(base, kind, scope):
    rows = []
    for page in range(50):
        params = dict(scope, page=page, size=60 if kind == "skins" else PAGE)
        if kind == "heroes":
            params["playable"] = "true"
        data = _get(base, f"/api/wiki/v1/{kind}", params)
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
                    _today())["items"]
    except urllib.error.HTTPError as error:
        if error.code != 404:
            print("hero history not read:", hero_id, error.code)
        return []
    except (urllib.error.URLError, OSError) as error:
        # The sending machine found no history for this hero (not published), so none came with the catalogue.
        if not OFFLINE:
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
                    "portrait": portrait, "former": former, "old": old})
    for kind, plural in (("item", "items"), ("enchantment", "enchantments"), ("spell", "spells"), ("arcana", "arcana")):
        for row in _rows(base, plural, scope):
            content = row.get("content") or {}
            asset = content.get("iconAssetId")
            icon = _asset_url((row.get("media") or {}).get(asset)) if asset else None
            entry = {"kind": kind, "id": row["id"], "name": _name(row), "code": row.get("code"),
                     "icons": [icon] if icon and kind != "arcana" else [], "portrait": None,
                     "tier": content.get("tier"), "branch": content.get("branchCode"), "color": content.get("color"),
                     "category": content.get("categoryCode"),
                     "stats": [v.get("key") for v in content.get("stats") or []] if kind == "arcana" else None,
                     "components": [c.get("itemId") for c in content.get("components") or []]}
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
    TOUCHED.add(os.path.relpath(file, CACHE))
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
