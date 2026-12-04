"""Fetches 1080p key frames of a video at the given video seconds (or ranges start:end:step) into cache/frames/<video>.

Usage: python grab.py <videoId> 1711 1800:2100:20 ...
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import cv2  # noqa: E402
import numpy as np  # noqa: E402

import dash  # noqa: E402
import paths  # noqa: E402
import ytsource  # noqa: E402


def source(video, height=1080):
    fmt = ytsource.video_format(ytsource.info(video), height)
    return dash.DashSource(fmt["url"], {"User-Agent": fmt.get("http_headers", {}).get("User-Agent", "Mozilla/5.0")},
                           refresh=lambda: ytsource.video_format(ytsource.info(video, fresh=0), height)["url"]).open()


def main():
    video = sys.argv[1]
    seconds = []
    for a in sys.argv[2:]:
        if ":" in a:
            s, e, k = (float(x) for x in a.split(":"))
            seconds += list(np.arange(s, e, k))
        else:
            seconds.append(float(a))
    folder = os.path.join(paths.CACHE, "frames", video)
    os.makedirs(folder, exist_ok=True)
    src = source(video)
    for t, frame in src.keyframes(seconds, 1920, 1080):
        cv2.imwrite(os.path.join(folder, f"k{int(t)}.png"), frame)
        print("key", round(t, 2))
    print(f"{src.bytes / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
