"""Frames of a YouTube DASH stream (fragmented MP4, H.264), fetched by byte range: only the first sample of each
fragment needed, or the few whole fragments of a short stretch, never the whole video."""

from __future__ import annotations

import struct
import subprocess
import time
import urllib.error
import urllib.request

import numpy as np


class Blocked(RuntimeError):
    """YouTube refused a request: stop and let a person look."""


def _boxes(b: bytes, start=0, end=None):
    end = len(b) if end is None else end
    o = start
    while o + 8 <= end:
        size, kind = struct.unpack_from(">I4s", b, o)
        head = 8
        if size == 1:
            size = struct.unpack_from(">Q", b, o + 8)[0]
            head = 16
        if size < 8:
            return
        yield kind.decode("latin1"), o, o + head, o + size
        o += size


def _find(b: bytes, path, start=0, end=None):
    for kind, s, body, e in _boxes(b, start, end):
        if kind == path[0]:
            return (kind, s, body, e) if len(path) == 1 else _find(b, path[1:], body, min(e, len(b)))
    return None


class DashSource:
    def __init__(self, url: str, headers: dict | None = None, refresh=None, pause: float = 0.15):
        self.url = url
        self.headers = headers or {}
        self.refresh = refresh
        self.pause = pause
        self.bytes = 0
        self.requests = 0
        self.waited = 0.0
        self.slow = 0
        self.refreshed = time.time()
        self.renewals = 0
        self.guess = 200_000

    def range(self, start: int, end: int) -> bytes:
        for attempt in range(4):
            status = 0
            try:
                req = urllib.request.Request(self.url, headers={**self.headers, "Range": f"bytes={start}-{end}"})
                began = time.perf_counter()
                with urllib.request.urlopen(req, timeout=60) as answer:
                    data = answer.read()
                took = time.perf_counter() - began
                self.bytes += len(data)
                self.requests += 1
                self.waited += took
                # A stream address that YouTube has started to throttle answers far below its normal speed: after a
                # few such answers in a row, ask for a new address (at most every ten minutes).
                self.slow = self.slow + 1 if took > 3 and len(data) / took < 150_000 else 0
                if self.slow >= 3 and self.refresh and time.time() - self.refreshed > 600:
                    self.url = self.refresh()
                    self.refreshed = time.time()
                    self.renewals += 1
                    self.slow = 0
                time.sleep(self.pause)
                return data
            except urllib.error.HTTPError as error:
                status = error.code
            except (urllib.error.URLError, TimeoutError, ConnectionError):
                if attempt >= 3:
                    raise
            if status == 429:
                raise Blocked("429")
            if status == 403 and self.refresh and attempt == 0:
                self.url = self.refresh()
                continue
            if status == 403 and attempt >= 1:
                raise Blocked("403")
            time.sleep(2 * (attempt + 1))
        raise RuntimeError(f"range failed with status {status}")

    def open(self) -> "DashSource":
        head = self.range(0, 65535)
        sidx = _find(head, ["sidx"])
        moov = _find(head, ["moov"])
        if not sidx or not moov:
            raise RuntimeError("no moov or sidx")
        if sidx[3] > len(head):
            head += self.range(len(head), sidx[3] - 1)
        self.init = head[:sidx[1]]
        o = sidx[2]
        version = head[o]
        o += 8
        scale = struct.unpack_from(">I", head, o)[0]
        o += 4
        if version == 0:
            t, first = struct.unpack_from(">II", head, o)
            o += 8
        else:
            t, first = struct.unpack_from(">QQ", head, o)
            o += 16
        o += 2
        count = struct.unpack_from(">H", head, o)[0]
        o += 2
        pos = sidx[3] + first
        self.frags = []
        for i in range(count):
            size, dur = struct.unpack_from(">II", head, o)
            size &= 0x7FFFFFFF
            o += 12
            self.frags.append((t / scale, dur / scale, pos, size))
            t += dur
            pos += size
        self.duration = t / scale
        avc = self.init.find(b"avcC")
        if avc < 0:
            raise RuntimeError("not H.264")
        p = avc + 4 + 5
        parts = []
        for _ in range(self.init[p] & 31):
            n = struct.unpack_from(">H", self.init, p + 1)[0]
            parts += [b"\0\0\0\1", self.init[p + 3:p + 3 + n]]
            p += 2 + n
        p += 1
        for _ in range(self.init[p]):
            n = struct.unpack_from(">H", self.init, p + 1)[0]
            parts += [b"\0\0\0\1", self.init[p + 3:p + 3 + n]]
            p += 2 + n
        self.params = b"".join(parts)
        return self

    def fragment_at(self, second: float) -> int:
        lo, hi = 0, len(self.frags) - 1
        while lo < hi:
            mid = (lo + hi + 1) // 2
            if self.frags[mid][0] <= second:
                lo = mid
            else:
                hi = mid - 1
        return lo

    def _first_sample(self, frag) -> bytes:
        _, _, pos, size = frag
        data = self.range(pos, pos + min(size, self.guess) - 1)
        moof = _find(data, ["moof"])
        trun = _find(data, ["moof", "traf", "trun"])
        tfhd = _find(data, ["moof", "traf", "tfhd"])
        o = trun[2]
        flags = struct.unpack_from(">I", data, o)[0] & 0xFFFFFF
        o += 8
        offset = moof[3] - moof[1] + 8
        if flags & 1:
            offset = struct.unpack_from(">i", data, o)[0]
            o += 4
        if flags & 4:
            o += 4
        if flags & 0x100:
            o += 4
        if flags & 0x200:
            sample = struct.unpack_from(">I", data, o)[0]
        else:
            q = tfhd[2]
            f = struct.unpack_from(">I", data, q)[0] & 0xFFFFFF
            q += 8
            if f & 1:
                q += 8
            if f & 2:
                q += 4
            if f & 8:
                q += 4
            sample = struct.unpack_from(">I", data, q)[0]
        start = moof[1] + offset
        need = start + sample
        if need > len(data):
            data += self.range(pos + len(data), pos + need - 1)
        self.guess = int(min(900_000, max(80_000, self.guess * 0.9 + (need + 12_000) * 0.1)))
        out = []
        p = start
        while p + 4 <= need:
            n = struct.unpack_from(">I", data, p)[0]
            if n <= 0 or p + 4 + n > need:
                break
            out += [b"\0\0\0\1", data[p + 4:p + 4 + n]]
            p += 4 + n
        return b"".join(out)

    def keyframes(self, seconds: list[float], width: int, height: int) -> list[tuple[float, np.ndarray]]:
        """The key frame at or just before each second (each fragment once), decoded to BGR at width x height."""
        picks = sorted({self.fragment_at(s) for s in seconds})
        out = []
        for start in range(0, len(picks), 24):
            batch = picks[start:start + 24]
            stream = b"".join(self.params + self._first_sample(self.frags[i]) for i in batch)
            result = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-f", "h264", "-i", "pipe:0",
                                     "-vf", f"scale={width}:{height}", "-fps_mode", "passthrough", "-f", "rawvideo",
                                     "-pix_fmt", "bgr24", "-"], input=stream, capture_output=True, timeout=300)
            size = width * height * 3
            frames = [np.frombuffer(result.stdout[k * size:(k + 1) * size], np.uint8).reshape(height, width, 3)
                      for k in range(len(result.stdout) // size)]
            if len(frames) != len(batch):
                raise RuntimeError(f"decoded {len(frames)}/{len(batch)} key frames")
            out += [(self.frags[i][0], f) for i, f in zip(batch, frames)]
        return out

    def stretch(self, start: float, end: float, step: float, width: int, height: int) -> list[tuple[float, np.ndarray]]:
        """A frame every step seconds from start to end, for what shows between two key frames. The fragments of the
        stretch are downloaded whole (about 250 KB a second at 720p), so it is for a minute or two."""
        first, last = self.frags[self.fragment_at(start)], self.frags[self.fragment_at(end)]
        data = self.init + self.range(first[2], last[2] + last[3] - 1)
        result = subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", "pipe:0",
                                 "-vf", f"fps=1/{step}:round=down,scale={width}:{height}", "-f", "rawvideo",
                                 "-pix_fmt", "bgr24", "-"], input=data, capture_output=True, timeout=300)
        size = width * height * 3
        if len(result.stdout) < size:
            raise RuntimeError(f"no frame in the stretch: {result.stderr[-200:]!r}")
        frames = (np.frombuffer(result.stdout[k * size:(k + 1) * size], np.uint8).reshape(height, width, 3)
                  for k in range(len(result.stdout) // size))
        return [(first[0] + k * step, frame) for k, frame in enumerate(frames) if start <= first[0] + k * step <= end]
