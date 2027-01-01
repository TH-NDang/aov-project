"""What Claude is paid for, and about how much that is. Everything else runs on this machine and costs nothing."""

import os
import re

PRICED_ON = "2026-12-27"
PRICES = {
    "claude-fable-5-2": (8, 10, 0.20, 40),
    "claude-fable-5-1": (10, 12.5, 0.25, 50),
    "claude-fable-5": (10, 12.5, 1, 50),
    "claude-opus-5-6": (4, 5, 0.20, 20),
    "claude-opus-5-5": (4, 5, 0.20, 20),
    "claude-opus-5": (5, 6.25, 0.50, 25),
    "claude-opus-4-8": (5, 6.25, 0.50, 25),
    "claude-opus-4-7": (5, 6.25, 0.50, 25),
    "claude-opus-4-6": (5, 6.25, 0.50, 25),
    "claude-sonnet-5-6": (2, 2.5, 0.10, 10),
    "claude-sonnet-5-5": (2, 2.5, 0.10, 10),
    "claude-sonnet-5": (2, 2.5, 0.20, 10),
    "claude-sonnet-4-6": (3, 3.75, 0.30, 15),
    "claude-haiku-5-5": (0.10, 0.125, 0.01, 0.50),
    "claude-haiku-4-5": (1, 1.25, 0.10, 5),
}
"""US dollars for a million tokens: read, written to the cache for five minutes, read from it, and answered. From
https://platform.claude.com/docs/en/about-claude/pricing on that day. A question here is far below the 100,000 tokens
from which Haiku 5.5 costs more."""

DONG = 26_270
DONG_ON = "2026-12-22"
"""What Vietcombank sold a US dollar for on that day."""


def used(model: str, usage: object) -> dict:
    """What one answer took, as the project keeps it. Its price is None where the model is not in the table."""
    tokens = [
        getattr(usage, name, None) or 0
        for name in ("input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens", "output_tokens")
    ]
    prices = PRICES.get(re.sub(r"-\d{8}$", "", model))
    usd = sum(count * price for count, price in zip(tokens, prices, strict=True)) / 1e6 if prices else None
    return {"model": model, "asked": sum(tokens[:3]), "answered": tokens[3], "usd": usd}


def money() -> dict:
    """How dollars are told in đồng, and from when both prices are."""
    own = os.environ.get("DUB_DONG", "")
    return {"dong": float(own) if own else DONG, "dongOn": "" if own else DONG_ON, "pricedOn": PRICED_ON}


def spend(project: dict, stage: str, lang: str = "", voice: str = "", seconds: float = 0, uses: list | None = None):
    """Adds to what a step of a project has taken so far: tries that failed and work done twice count too."""
    row = next((r for r in project["spent"] if (r["stage"], r["lang"], r["voice"]) == (stage, lang, voice)), None)
    if not row:
        row = {"stage": stage, "lang": lang, "voice": voice, "seconds": 0, "claude": []}
        project["spent"].append(row)
    row["seconds"] = round(row["seconds"] + seconds, 1)
    for use in uses or []:
        same = next((one for one in row["claude"] if one["model"] == use["model"]), None)
        if not same:
            row["claude"].append(dict(use))
            continue
        for what in ("asked", "answered"):
            same[what] += use[what]
        same["usd"] = None if None in (same["usd"], use["usd"]) else same["usd"] + use["usd"]


def total(project: dict) -> dict:
    """All of it together, for the list of videos."""
    uses = [use for row in project["spent"] for use in row["claude"]]
    prices = [use["usd"] for use in uses]
    return {
        "seconds": sum(row["seconds"] for row in project["spent"]),
        "tokens": sum(use["asked"] + use["answered"] for use in uses),
        "usd": None if None in prices else sum(prices),
    }
