"""Catalogue icons, downloaded once and kept decoded in memory.

Wiki assets never change behind their address (a new picture gets a new key), so an icon read once stays right until
the process ends; the store only forgets the icons used longest ago when it holds more than its limit.
"""

from __future__ import annotations

import logging
import threading
import urllib.request
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
from typing import Callable
from urllib.parse import urlsplit

import numpy as np

from .icons import decode

log = logging.getLogger(__name__)

MAX_ICON_BYTES = 2 * 1024 * 1024
TIMEOUT_SECONDS = 10


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    """A redirect could lead outside the allowed addresses, so it is an error."""

    def redirect_request(self, *args, **kwargs):
        return None


_OPENER = urllib.request.build_opener(_NoRedirect)


def fetch_url(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "aov-image-reader/1"})
    with _OPENER.open(request, timeout=TIMEOUT_SECONDS) as answer:
        data = answer.read(MAX_ICON_BYTES + 1)
    if len(data) > MAX_ICON_BYTES:
        raise ValueError("icon too large")
    return data


class IconStore:
    """Decoded icons by address. `prefixes` limits where icons are read from (the public base address of the wiki's
    media); without any, an icon may come from any https address."""

    def __init__(self, prefixes: list[str] | None = None, limit: int = 4000, workers: int = 8,
                 fetch: Callable[[str], bytes] = fetch_url):
        self.prefixes = [p.rstrip("/") + "/" for p in prefixes or [] if p.strip()]
        self.limit = limit
        self.workers = workers
        self.fetch = fetch
        self._icons: OrderedDict[str, np.ndarray | None] = OrderedDict()
        self._lock = threading.Lock()

    def allowed(self, url: str) -> bool:
        parts = urlsplit(url)
        if parts.scheme not in ("https", "http") or not parts.hostname or parts.username or parts.password:
            return False
        if self.prefixes:
            return any(url.startswith(prefix) for prefix in self.prefixes)
        return parts.scheme == "https"

    def get_many(self, urls: list[str]) -> dict[str, np.ndarray | None]:
        """Pictures of the addresses; None for an address that is not allowed or could not be read as a picture."""
        wanted = list(dict.fromkeys(urls))
        known: dict[str, np.ndarray | None] = {}
        missing = []
        with self._lock:
            for url in wanted:
                if url in self._icons:
                    self._icons.move_to_end(url)
                    known[url] = self._icons[url]
                elif self.allowed(url):
                    missing.append(url)
                else:
                    known[url] = None
        if missing:
            with ThreadPoolExecutor(max_workers=self.workers) as pool:
                pictures = list(pool.map(self._read, missing))
            with self._lock:
                for url, picture in zip(missing, pictures):
                    known[url] = picture
                    # A failure is not remembered, so the next reading tries the address again.
                    if picture is not None:
                        self._icons[url] = picture
                while len(self._icons) > self.limit:
                    self._icons.popitem(last=False)
        return known

    def _read(self, url: str) -> np.ndarray | None:
        try:
            return decode(self.fetch(url))
        except Exception as failure:  # noqa: BLE001 (one unreadable icon must not stop the reading)
            log.warning("Icon %s could not be read: %s", url, failure)
            return None
