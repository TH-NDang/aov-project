"""The build check of the image: a drawn screen read with drawn icons, and drawn words read by the OCR models."""

from __future__ import annotations

from . import samples
from .matcher import Matcher, Template, TemplateSet
from .text import TextReader


def run(text: TextReader, threads: int) -> str:
    templates = [Template("item", f"item-{n}", samples.icon(n)) for n in range(12)]
    picture = samples.screen(640, 360, 1)
    samples.paste(picture, templates[3].picture, 100, 80, 48, round_cut=False)
    samples.paste(picture, templates[7].picture, 400, 200, 36, round_cut=False)
    found = {f.id for f in Matcher(TemplateSet(templates, threads)).read(picture)}
    if not {"item-3", "item-7"} <= found:
        raise SystemExit(f"The icon search did not find the drawn icons: {sorted(found)}")
    words = text.self_check()
    if "ARCANA" not in words.upper() or "PLAYER" not in words.upper():
        raise SystemExit(f"The OCR did not read the drawn words, one of them written upwards: {words!r}")
    return f"Icons found: {sorted(found)}. Text read: {words!r}."
