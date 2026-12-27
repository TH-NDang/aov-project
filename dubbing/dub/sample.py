"""A small video that is dubbed already, to try the screen with before any model is fetched."""

import json
import shutil
from pathlib import Path

from . import media
from .store import Store

FOLDER = Path(__file__).parent / "sample"
OWN = ("id", "rev", "created", "updated")
"""What the new project does not take from the kept one."""


def there() -> bool:
    return (FOLDER / "project.json").exists()


def add(store: Store) -> dict:
    kept = json.loads((FOLDER / "project.json").read_text(encoding="utf-8"))
    # Its narrator is a made voice, nobody's own.
    project = store.create(kept["name"], kept["source"], kept["targets"], kept["engine"], consent=True)["id"]
    target = store.folder(project)
    (target / "takes").mkdir()
    for name in (kept["source"], "poster.jpg"):
        shutil.copyfile(FOLDER / name, target / name)
    # The sounds travel compressed and are laid out here as the work wants them, all in one go.
    sounds = sorted(FOLDER.rglob("*.opus"))
    inputs = [part for sound in sounds for part in ("-i", sound)]
    outputs = [
        part
        for index, sound in enumerate(sounds)
        for part in ("-map", index, (target / sound.relative_to(FOLDER)).with_suffix(".wav"))
    ]
    media.run(*inputs, *outputs)
    media.bed_copy(target / "bed.wav", target / "bed.m4a")
    kept["unrecorded"] = True  # its work was done elsewhere
    store.change(project, lambda p: p.update({key: value for key, value in kept.items() if key not in OWN}))
    return store.snapshot(project)
