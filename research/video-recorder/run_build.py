"""Reads the build path of every game of one video (or the games given) and writes one JSON per game to out/builds.

Usage: python run_build.py <videoId> [--games=id,id] [--step=15] [--sheets]
"""

from __future__ import annotations

import json
import os
import sys
import time
from collections import Counter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import paths  # noqa: E402,F401  (puts the image reader on the path)
sys.path.insert(0, HERE)

import cv2  # noqa: E402
import numpy as np  # noqa: E402

import board_fit  # noqa: E402
import build_path  # noqa: E402
import catalog  # noqa: E402
import dash  # noqa: E402
import derive  # noqa: E402
import games  # noqa: E402
import grid  # noqa: E402
import kept_frames  # noqa: E402
import ytsource  # noqa: E402
from reader.matcher import Matcher, Template, TemplateSet  # noqa: E402
from reader.store import IconStore  # noqa: E402
from slots import SlotReader  # noqa: E402

OUT = os.path.join(paths.OUT, "builds")
SHEETS = os.path.join(paths.OUT, "sheets")
WIKI = paths.WIKI


def opt(name, default=None):
    hit = next((a for a in sys.argv[1:] if a.startswith(f"--{name}=")), None)
    return hit.split("=", 1)[1] if hit else default


def log(*parts):
    print(time.strftime("%H:%M:%S"), *parts, flush=True)


class Kit:
    """Catalogue pictures and readers, built once per region and locale."""

    def __init__(self, region, locale):
        self.things = catalog.things(WIKI, region, locale)
        self.by_id = {t["id"]: t for t in self.things}
        self.store = IconStore(fetch=catalog.icon_fetch)
        use = [t for t in self.things if t["kind"] in ("item", "hero")]
        self.pictures = self.store.get_many([u for t in use for u in t["icons"]])
        items = [Template(t["kind"], t["id"], self.pictures[u], coarse=n == 0)
                 for t in use if t["kind"] == "item" for n, u in enumerate(t["icons"])
                 if self.pictures.get(u) is not None]
        self.detect = Matcher(TemplateSet(items, 4))
        self.slots = SlotReader(self.things, self.pictures)

    def heroes(self, ids):
        mine = [t for t in self.things if t["kind"] == "hero" and t["id"] in ids]
        return Matcher(TemplateSet([Template("hero", t["id"], self.pictures[u], coarse=n == 0)
                                    for t in mine for n, u in enumerate(t["icons"])
                                    if self.pictures.get(u) is not None], 4))


def detect_bottom(matcher, frame, scale=1.6, top=0.6, left=0.15, right=0.85):
    """Icons of the lower middle of a frame, read on an enlarged crop so that small panel icons pass the reader's
    smallest size; boxes come back in frame pixels."""
    h, w = frame.shape[:2]
    y0, x0, x1 = int(h * top), int(w * left), int(w * right)
    crop = cv2.resize(frame[y0:, x0:x1], None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    out = []
    for x in matcher.read(crop):
        bx, by, bw, bh = x.box
        out.append((x, (bx / scale + x0, by / scale + y0, bw / scale, bh / scale)))
    return out


PORTRAIT_SCORE = 0.6
PORTRAIT_MARGIN = 0.05


def portrait_votes(kit, frames, strips, hero_ids) -> None:
    """Panels whose portraits are too small for the icon finder: each frame compares the portrait spot of every strip
    with the game's ten heroes (at a few sizes, a few pixels either way) and votes for the best clear one. The pictures
    lose a sixth on each edge first: the panel draws its own frame over the portrait's edge."""
    pictures = []
    for t in kit.things:
        if t["kind"] != "hero" or t["id"] not in hero_ids:
            continue
        for u in t["icons"]:
            pic = kit.pictures.get(u)
            if pic is not None:
                pictures.append((t["id"], pic[:, :, :3] if pic.ndim == 3 and pic.shape[2] == 4 else pic))
    sized = {}
    for t, frame in frames:
        for s in strips:
            if not s.portrait:
                continue
            x, y, size = s.portrait
            pad = max(4, int(size * 0.3))
            crop = frame[max(0, int(y) - pad):int(y + size) + pad, max(0, int(x) - pad):int(x + size) + pad]
            best: dict[str, float] = {}
            for n in (int(size) - 2, int(size), int(size) + 2):
                if crop.shape[0] < n or crop.shape[1] < n:
                    continue
                for k, (hid, pic) in enumerate(pictures):
                    tpl = sized.get((k, n))
                    if tpl is None:
                        edge = n // 6
                        tpl = cv2.resize(pic, (n, n), interpolation=cv2.INTER_AREA)[edge:n - edge, edge:n - edge]
                        sized[(k, n)] = tpl
                    score = float(cv2.matchTemplate(crop, tpl, cv2.TM_CCOEFF_NORMED).max())
                    best[hid] = max(best.get(hid, 0.0), score)
            ranked = sorted(best.items(), key=lambda kv: -kv[1])
            if ranked and ranked[0][1] >= PORTRAIT_SCORE and (
                    len(ranked) == 1 or ranked[0][1] - ranked[1][1] >= PORTRAIT_MARGIN):
                s.heroes[ranked[0][0]] += 1


# A board stands wrong when more than this share of its rows cannot be read on the frames that show it best.
UNREAD = 1 / 3


def told(kit, frames, strips) -> tuple[int, int]:
    """How many items the strips show on the frames, and how many rows cannot be read."""
    rows = [build_path.Row(s) for s in strips]
    seen = [o for frame in frames for o in build_path.read_rows(frame, rows, kit.slots)]
    return sum(len(o[0]) for o in seen if o), sum(1 for o in seen if o is None)


def by_boards(kit, frames, known):
    """The known board that meets the frames best, laid on frames of the later game."""
    width, height = frames[0][1].shape[1], frames[0][1].shape[0]
    boards = [("w26", grid.w26(width, height)), ("w26-lead", grid.w26_lead(width, height)),
              ("w26-stats", grid.w26_stats(width, height)), ("aic26", grid.aic26(width, height)),
              ("native", grid.native(width, height))]
    boards += grid.native_sizes(width, height)
    if known:
        boards.insert(0, ("previous", known))
    return board_fit.fit(kit.slots, frames, boards)


def by_icons(kit, frames):
    """The board found from the item icons themselves, for a broadcast that draws one nobody measured."""
    boxes = []
    for t, frame in (frames[len(frames) // 2::2] + frames[len(frames) // 4:len(frames) // 2:2])[:30]:
        boxes += [box for x, box in detect_bottom(kit.detect, frame) if x.kind == "item"]
    strips = grid.complete(grid.strips(boxes))
    return (strips, "icons") if len(strips) == 10 else None


def lattice(kit, frames, known=None):
    """The panel strips of a game and how they were found: a known board, or the one found from item icons when none
    is met or the rows of the one met cannot be read. Either is moved to where its items stand."""
    best = 0, None, None
    for found in (lambda: by_boards(kit, frames, known), lambda: by_icons(kit, frames)):
        strips, how = found() or (None, None)
        if strips is None:
            continue
        late = sorted((board_fit.clear_items(kit.slots, f, [strips[1], strips[3], strips[6], strips[8]]), k)
                      for k, (_, f) in enumerate(frames))[::-1][:6]
        shown = [frames[k][1] for n, k in late if n >= 3]
        if not shown:
            continue
        strips = board_fit.settle(kit.slots, shown, strips)
        strips, rows = board_fit.in_rows(kit.slots, shown, strips)
        strips, moves = board_fit.in_step(kit.slots, shown, strips)
        if rows or any(moves):
            strips = board_fit.settle(kit.slots, shown, strips)
            how += f" moved {moves[0]} {moves[1]}" + (f" rows {rows}" if rows else "")
        items, unread = told(kit, shown, strips)
        if items > best[0]:
            best = items, strips, how
        if unread <= UNREAD * len(strips) * len(shown):
            break
    return best[1], best[2]


def cached_keyframes(source, game, seconds):
    """Key frames, kept on disk as PNG with --keep so a rerun during development fetches nothing."""
    if "--keep" not in sys.argv:
        return source.keyframes(seconds, 1920, 1080)
    folder = os.path.join(paths.CACHE, "keep", game["id"])
    os.makedirs(folder, exist_ok=True)
    index = os.path.join(folder, "index.json")
    if os.path.exists(index):
        times = json.load(open(index))
        return [(t, cv2.imread(os.path.join(folder, f"{k}.png"))) for k, t in enumerate(times)]
    got = source.keyframes(seconds, 1920, 1080)
    for k, (t, frame) in enumerate(got):
        cv2.imwrite(os.path.join(folder, f"{k}.png"), frame)
    json.dump([t for t, _ in got], open(index, "w"))
    return got


def read_game(kit: Kit, source: dash.DashSource, game: dict, step: float, sheets: bool) -> dict:
    content = game["content"]
    people = games.participants(content)
    begin, end = games.video_span(content)
    to_game = games.video_to_game(content)
    seconds = list(np.arange(begin + 20, end - 2, step)) + kept_frames.closing(end)
    t0 = time.perf_counter()
    got = cached_keyframes(source, game, seconds)
    frames = [(t, f) for t, f in got if begin + 5 <= t <= end]
    fetched = time.perf_counter() - t0
    if not (content.get("timeline") or {}).get("fights") or games.lacks_objectives(content):
        # run_fights.py reads the teamfights and what each team took from these later.
        for t, frame in got:
            if begin + 5 <= t <= end + 5:
                kept_frames.keep(game["id"], t, frame)
    strips, how = lattice(kit, frames, game.get("_lattice"))
    if strips is None:
        return {"gameId": game["id"], "status": "NO_PANEL", "frames": len(frames)}
    game["_lattice"] = strips
    # Fresh strips: the hero votes of the game before must not count for this one.
    strips = [grid.Strip(s.x0, s.y, s.pitch, s.side, s.seen, portrait=s.portrait) for s in strips]
    own = kit.heroes({p["heroId"] for p in people})
    found = []
    # A third of the frames shows every head often enough; a game sampled thinly needs them all.
    looked = frames[::3] if len(frames) >= 60 else frames
    for t, frame in looked:
        for x, box in detect_bottom(own, frame):
            found.append((x.id, box))
    grid.bind(strips, found)
    if any(s.portrait for s in strips):
        portrait_votes(kit, looked, strips, {p["heroId"] for p in people})
    rows = [build_path.Row(s) for s in strips]
    for t, frame in frames:
        for r, got in zip(rows, build_path.read_rows(frame, rows, kit.slots)):
            if got is None:
                r.unseen += 1
            else:
                r.seen.append(build_path.Observation(to_game(t), *got))
    result = {"gameId": game["id"], "status": "OK", "video": content.get("sourceUrl"), "frames": len(frames),
              "panel": how, "fetchSeconds": round(fetched, 1), "participants": people,
              "strips": [{"box": [round(r.strip.x0, 1), round(r.strip.y, 1), round(r.strip.pitch, 2),
                                  round(r.strip.side, 1)],
                          "votes": dict(r.strip.heroes), "unseen": r.unseen,
                          "observations": [[round(o.second, 1), o.items, o.unknown, *([o.leaning] if o.leaning else [])]
                                           for o in r.seen]} for r in rows]}
    derive.derive(result, kit.by_id)
    by_hero = {p["heroId"]: p for p in people}
    build_path.bind(rows, people)
    if sheets:
        os.makedirs(SHEETS, exist_ok=True)
        from sheet import slot_sheet
        by_pic = {t["id"]: kit.pictures[t["icons"][0]] for t in kit.things
                  if t["kind"] == "item" and t["icons"] and kit.pictures.get(t["icons"][0]) is not None}
        for k in (len(frames) // 3, 2 * len(frames) // 3, len(frames) - 1):
            t, frame = frames[k]
            reads = [kit.slots.read(frame, r.strip.boxes()) for r in rows]
            labels = [(by_hero[r.hero]["heroName"] if r.hero else "?") for r in rows]
            cv2.imwrite(os.path.join(SHEETS, f"{game['id']}_{int(to_game(t))}.png"),
                        slot_sheet(frame, [r.strip for r in rows], reads, by_pic, {}, labels))
    return result


def run_video(video: str, found: list[dict], kit: Kit, step: float = 15, sheets: bool = False) -> list[dict]:
    """Reads every game given of one video, writing one result file each; YouTube refusals stop the caller."""
    data = ytsource.info(video)
    fmt = ytsource.video_format(data)
    source = dash.DashSource(fmt["url"], {"User-Agent": fmt.get("http_headers", {}).get("User-Agent", "Mozilla/5.0")},
                             refresh=lambda: ytsource.video_format(ytsource.info(video, fresh=0))["url"]).open()
    os.makedirs(OUT, exist_ok=True)
    previous, results = None, []
    for g in sorted(found, key=lambda g: g["content"].get("sourceTimestampSeconds") or 0):
        g["_lattice"] = previous
        began = time.perf_counter()
        before = source.bytes
        waited = source.waited
        try:
            result = read_game(kit, source, g, step, sheets)
        except dash.Blocked:
            raise
        except Exception as error:  # one game failing must not stop the video
            result = {"gameId": g["id"], "status": "ERROR", "error": repr(error)[:400]}
        previous = g.get("_lattice") or previous
        result["version"] = g.get("version")
        result["tournament"] = g.get("tournament")
        result["bytes"] = source.bytes - before
        result["seconds"] = round(time.perf_counter() - began, 1)
        result["waited"] = round(source.waited - waited, 1)
        with open(os.path.join(OUT, f"{g['id']}.json"), "w", encoding="utf-8") as handle:
            json.dump(result, handle, ensure_ascii=False, indent=1)
        log(video, g["content"].get("number"), g["id"][:8], result["status"], f"{result['bytes'] / 1e6:.1f} MB",
            f"{result['seconds']}s (network {result['waited']}s, renewals {source.renewals})",
            "; ".join(result.get("notes") or [])[:160])
        results.append(result)
    return results


def main():
    video = sys.argv[1]
    wanted = set(filter(None, (opt("games") or "").split(",")))
    found = [g for g in games.by_video(video) if g["content"].get("sourceTimestampSeconds") is not None
             and g["content"].get("durationSeconds")]
    if wanted:
        found = [g for g in found if g["id"] in wanted]
    if not found:
        log(video, "no game with a known span")
        return
    first = found[0]["content"]
    kit = Kit(first.get("region") or "VN", first.get("locale") or "vi-VN")
    run_video(video, found, kit, float(opt("step", 15)), "--sheets" in sys.argv)


if __name__ == "__main__":
    main()
