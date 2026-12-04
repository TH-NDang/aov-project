"""Where the recorder keeps its data and finds the image reader, set by environment variables.

RECORDER_DATA    folder for caches and results (default: .local-state/video-recorder in the repository)
RECORDER_READER  folder of the image reader (default: infra/image-reader in the repository)
YOUTUBE_COOKIES  glob of Netscape cookie files, used in turn; none means no cookies
AOV_WIKI         public Wiki API origin for the catalogue (default: http://localhost:8080)
AOV_DB_CONTAINER database container of the laptop copy (default: wiki-service-postgres-1)
"""

from __future__ import annotations

import glob
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
DATA = os.environ.get("RECORDER_DATA") or os.path.join(REPO, ".local-state", "video-recorder")
READER = os.environ.get("RECORDER_READER") or os.path.join(REPO, "infra", "image-reader")
CACHE = os.path.join(DATA, "cache")
OUT = os.path.join(DATA, "out")
WIKI = os.environ.get("AOV_WIKI", "http://localhost:8080")
COOKIES = sorted(glob.glob(os.environ["YOUTUBE_COOKIES"])) if os.environ.get("YOUTUBE_COOKIES") else []

if READER not in sys.path:
    sys.path.insert(0, READER)
