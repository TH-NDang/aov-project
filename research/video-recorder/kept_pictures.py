"""The pictures the readers compare frames with: small parts of the game's screens and of the broadcasts.

They belong to the game and to the broadcasters, so they are not in git. They live in the private source collection
"anh-cong-cu-doc-anh" and are pulled to their place beside the readers (README.md, "Ảnh mẫu").
"""

from __future__ import annotations

import os

PULL = ("pull the pictures of the reading tools first: pnpm sources:sync pull --collection anh-cong-cu-doc-anh "
        "--to ../../../research --apply, in frontend/apps/admin-aov")


def required(path: str) -> str:
    """The path of a kept picture. A reader without it would leave values out without a word, so it stops instead."""
    if not os.path.exists(path):
        raise FileNotFoundError(f"{os.path.basename(path)} is missing: {PULL}")
    return path
