"""Hands the games of the running tournaments to GitHub Actions and its readings back, through one private R2 bucket.

The server holds the games and the Wiki; GitHub Actions has the time to read videos. Neither reaches the other, as
athahub only answers its owner's address, so they leave files for each other in the bucket (r2.py):

  send               on the server: the games of the running tournaments (games.running) with the catalogue answers
                     and icons they are read with -> inbox/bundle.tar.gz
  fetch [--env=F]    on GitHub: that bundle and the state of the runs before (state/state.tar.gz) into RECORDER_DATA;
                     the settings the reading needs (RECORDER_GAMES, AOV_WIKI, ...) are appended to F (GITHUB_ENV)
  store              on GitHub: the fills (patches.jsonl and the lists beside it) -> outbox/latest.tar.gz and a copy
                     named by the time, and what the next run needs -> state/state.tar.gz
  receive <folder>   on the server: the newest fills into the folder, for apply_fills.py (FILLS_PATCHES)

Nothing here writes to a game: apply_fills.py does, when a person runs it. The bucket's key comes from the environment
(r2.py) and is never printed.
"""

from __future__ import annotations

import datetime
import glob
import json
import os
import shutil
import sys
import tarfile
import tempfile
import urllib.error

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import paths  # noqa: E402
import r2  # noqa: E402

INBOX = "inbox/bundle.tar.gz"
STATE = "state/state.tar.gz"
OUTBOX = "outbox/latest.tar.gz"
# Inside RECORDER_DATA: the games and the facts of the sending, as fetch leaves them.
BUNDLE = "bundle"
GAMES = os.path.join(BUNDLE, "games.json")
MANIFEST = os.path.join(BUNDLE, "manifest.json")
# Files of the readings that go back to the server.
RESULTS = ("patches.jsonl", "seat_conflicts.jsonl", "wrong_records.jsonl", "summary.json")
# Games sent longer ago than this are still read, with a warning: the server's timer may have stopped.
STALE_HOURS = 30


def _now() -> datetime.datetime:
    return datetime.datetime.now(datetime.timezone.utc)


def _pack(target: str, files: dict[str, str]) -> int:
    """A gzipped tar of {name in the archive: path}; returns its size."""
    with tarfile.open(target, "w:gz") as tar:
        for name, path in sorted(files.items()):
            tar.add(path, arcname=name, recursive=False)
    return os.path.getsize(target)


def _unpack(archive: str, folder: str) -> list[str]:
    """Extracts into the folder, refusing names that leave it or are not plain files and folders."""
    os.makedirs(folder, exist_ok=True)
    root = os.path.realpath(folder)
    with tarfile.open(archive, "r:gz") as tar:
        members = tar.getmembers()
        for m in members:
            where = os.path.realpath(os.path.join(root, m.name))
            if not (m.isfile() or m.isdir()) or os.path.commonpath([root, where]) != root:
                raise SystemExit(f"Refused an archive entry: {m.name!r}")
        if hasattr(tarfile, "data_filter"):
            tar.extractall(root, filter="data")
        else:  # Python before 3.12 and 3.11.4: the names were checked above
            tar.extractall(root)
    return [m.name for m in members if m.isfile()]


def _files_under(base: str, relative: str) -> dict[str, str]:
    """{path relative to base: path} of every file under base/relative."""
    out = {}
    top = os.path.join(base, relative)
    for folder, _, names in os.walk(top):
        for n in names:
            path = os.path.join(folder, n)
            out[os.path.relpath(path, base).replace(os.sep, "/")] = path
    return out


def warm(found: list[dict]) -> int:
    """Reads the catalogue afresh for the regions of the games, with every icon it names; returns how many icons
    could not be read."""
    import catalog

    catalog.REFRESH = True
    scopes = {("VN", "vi-VN")} | {((g["content"].get("region") or "VN"), (g["content"].get("locale") or "vi-VN"))
                                   for g in found}
    unread = 0
    for region, locale in sorted(scopes):
        for thing in catalog.things(paths.WIKI, region, locale):
            for url in [*(thing.get("icons") or []), thing.get("portrait"), *(thing.get("old") or [])]:
                # Old looks named by the owner are files of this machine; they travel as faces/known.
                if not url or not url.startswith("http"):
                    continue
                try:
                    catalog.icon_fetch(url)
                except (urllib.error.URLError, OSError):
                    unread += 1
    return unread


def send(bucket: r2.Bucket) -> None:
    import catalog
    import export_games
    import games

    names = games.running()
    found = export_games.export(names) if names else []
    missing = warm(found)
    manifest = {"sentAt": _now().isoformat(timespec="seconds"), "tournaments": names, "games": len(found),
                "wiki": paths.WIKI, "history": catalog.HISTORY, "day": catalog._today()}
    work = tempfile.mkdtemp(prefix="aov-send-")
    try:
        with open(os.path.join(work, "games.json"), "w", encoding="utf-8") as handle:
            json.dump(found, handle, ensure_ascii=False)
        with open(os.path.join(work, "manifest.json"), "w", encoding="utf-8") as handle:
            json.dump(manifest, handle, ensure_ascii=False, indent=1)
        files = {f"{BUNDLE}/games.json": os.path.join(work, "games.json"),
                 f"{BUNDLE}/manifest.json": os.path.join(work, "manifest.json")}
        for name in sorted(catalog.TOUCHED):
            path = os.path.join(paths.CACHE, name)
            if os.path.isfile(path):
                files["cache/" + name.replace(os.sep, "/")] = path
        files.update(_files_under(paths.DATA, os.path.join("faces", "known")))
        size = _pack(os.path.join(work, "bundle.tar.gz"), files)
        bucket.put(INBOX, os.path.join(work, "bundle.tar.gz"))
    finally:
        shutil.rmtree(work, ignore_errors=True)
    print(f"sent {len(found)} games of {len(names)} running tournaments ({', '.join(names) or 'none'}),",
          f"{len(files)} files, {size / 1e6:.1f} MB; {missing} icons could not be read")


def fetch(bucket: r2.Bucket, env_file: str | None) -> None:
    work = tempfile.mkdtemp(prefix="aov-fetch-")
    try:
        if not bucket.get(INBOX, os.path.join(work, "bundle.tar.gz")):
            raise SystemExit("No games were sent yet: run `python exchange.py send` on the server.")
        _unpack(os.path.join(work, "bundle.tar.gz"), paths.DATA)
        kept = bucket.get(STATE, os.path.join(work, "state.tar.gz"))
        if kept:
            _unpack(os.path.join(work, "state.tar.gz"), paths.DATA)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    with open(os.path.join(paths.DATA, MANIFEST), encoding="utf-8") as handle:
        manifest = json.load(handle)
    age = (_now() - datetime.datetime.fromisoformat(manifest["sentAt"])).total_seconds() / 3600
    print(f"{manifest['games']} games of {', '.join(manifest['tournaments']) or 'no running tournament'},",
          f"sent {age:.1f} hours ago;", "state of the runs before kept" if kept else "first run")
    if age > STALE_HOURS:
        print(f"warning: the games were sent {age:.0f} hours ago; is the server still sending them?")
    settings = {"RECORDER_GAMES": os.path.join(paths.DATA, GAMES), "AOV_WIKI": manifest["wiki"],
                "AOV_WIKI_DAY": manifest["day"], "AOV_WIKI_OFFLINE": "1"}
    if manifest.get("history"):
        settings["AOV_WIKI_HISTORY"] = manifest["history"]
    lines = "".join(f"{k}={v}\n" for k, v in settings.items())
    if env_file:
        with open(env_file, "a", encoding="utf-8") as handle:
            handle.write(lines)
    else:
        print(lines, end="")


def _sent_games() -> list[dict]:
    path = os.path.join(paths.DATA, GAMES)
    if not os.path.exists(path):
        return []
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)


def store(bucket: r2.Bucket) -> None:
    import games

    sent = _sent_games()
    ids = {g["id"] for g in sent}
    videos = {games.video_id(g["content"].get("sourceUrl")) for g in sent} - {None}
    # What the next run needs: the readings of the games still sent, and the clock scans of their videos.
    state = {f"out/unread/{i}.json": os.path.join(paths.OUT, "unread", f"{i}.json") for i in ids}
    for video in videos:
        for path in glob.glob(os.path.join(paths.CACHE, "scan", f"{video}_*")):
            state["cache/scan/" + os.path.basename(path)] = path
    state = {name: path for name, path in state.items() if os.path.isfile(path)}
    results = {f"out/{n}": os.path.join(paths.OUT, n) for n in RESULTS if os.path.isfile(os.path.join(paths.OUT, n))}
    # Pick cards the reader could not name, for the owner to name (faces.py).
    for name, path in _files_under(paths.DATA, os.path.join("faces", "unread")).items():
        if name.split("/")[2] in ids:
            results[name] = path
    work = tempfile.mkdtemp(prefix="aov-store-")
    try:
        if state:
            size = _pack(os.path.join(work, "state.tar.gz"), state)
            bucket.put(STATE, os.path.join(work, "state.tar.gz"))
            print(f"state kept: {len(state)} files, {size / 1e6:.1f} MB")
        if "out/patches.jsonl" in results:
            size = _pack(os.path.join(work, "results.tar.gz"), results)
            stamp = _now().strftime("%Y%m%dT%H%M%SZ")
            bucket.put(f"outbox/{stamp}.tar.gz", os.path.join(work, "results.tar.gz"))
            bucket.put(OUTBOX, os.path.join(work, "results.tar.gz"))
            print(f"readings sent: {len(results)} files, {size / 1e6:.1f} MB (outbox/{stamp}.tar.gz)")
        else:
            print("no fills were made, so nothing was sent back")
    finally:
        shutil.rmtree(work, ignore_errors=True)


def receive(bucket: r2.Bucket, folder: str) -> None:
    work = tempfile.mkdtemp(prefix="aov-receive-")
    try:
        if not bucket.get(OUTBOX, os.path.join(work, "results.tar.gz")):
            raise SystemExit("GitHub Actions has sent no readings yet.")
        _unpack(os.path.join(work, "results.tar.gz"), folder)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    summary_path = os.path.join(folder, "out", "summary.json")
    if os.path.exists(summary_path):
        with open(summary_path, encoding="utf-8") as handle:
            summary = json.load(handle)
        print(f"readings of {summary.get('finished')}: {summary.get('fills', 0)} games with fills,",
              f"{len(summary.get('videos') or [])} videos looked at", f"(stopped: {summary['stopped']})"
              if summary.get("stopped") else "")
    patches = os.path.join(os.path.abspath(folder), "out", "patches.jsonl")
    print(f"check them with: FILLS_PATCHES={patches} python3 apply_fills.py check")


def main(argv: list[str]) -> None:
    if not argv or argv[0] not in ("send", "fetch", "store", "receive") or (argv[0] == "receive" and len(argv) < 2):
        raise SystemExit(__doc__)
    bucket = r2.Bucket.from_env()
    if argv[0] == "send":
        send(bucket)
    elif argv[0] == "fetch":
        env_file = next((a.split("=", 1)[1] for a in argv[1:] if a.startswith("--env=")), None)
        fetch(bucket, env_file)
    elif argv[0] == "store":
        store(bucket)
    else:
        receive(bucket, argv[1])


if __name__ == "__main__":
    main(sys.argv[1:])
