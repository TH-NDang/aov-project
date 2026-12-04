"""The catalogue of a game read from the public Wiki API, with icons cached on disk."""

from __future__ import annotations

import hashlib
import json
import os
import urllib.parse
import urllib.request

import paths

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = paths.CACHE
PAGE = 100


def _get(base: str, path: str, params: dict) -> dict | list:
    query = urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
    url = f"{base}{path}?{query}"
    key = hashlib.sha1(url.encode()).hexdigest()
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
        out.append({"kind": "hero", "id": h["id"], "name": _name(h), "code": h["code"], "icons": icons,
                    "portrait": portrait})
    for kind, plural in (("item", "items"), ("enchantment", "enchantments"), ("spell", "spells"), ("arcana", "arcana")):
        for row in _rows(base, plural, scope):
            content = row.get("content") or {}
            asset = content.get("iconAssetId")
            icon = _asset_url((row.get("media") or {}).get(asset)) if asset else None
            entry = {"kind": kind, "id": row["id"], "name": _name(row), "code": row.get("code"),
                     "icons": [icon] if icon and kind != "arcana" else [], "portrait": None,
                     "tier": content.get("tier"), "branch": content.get("branchCode"), "color": content.get("color"),
                     "category": content.get("categoryCode"),
                     "components": [c.get("itemId") for c in content.get("components") or []]}
            if kind == "arcana" or entry["icons"]:
                out.append(entry)
    return out


def icon_fetch(url: str) -> bytes:
    """Icons by address, kept on disk: Wiki assets never change behind their address."""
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
