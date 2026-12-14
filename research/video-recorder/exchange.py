"""Hands the games of the running tournaments to GitHub Actions and its readings back, through one private R2 bucket.

The server holds the games and the Wiki; GitHub Actions has the time to read videos. Neither reaches the other, as
athahub only answers its owner's address, so they leave files for each other in the bucket (r2.py):

  send [--force]     on the server: the games of the running tournaments (games.running) with the catalogue answers
                     and icons they are read with -> inbox/bundle.tar.gz, only when something changed since the last
                     sending (--force sends anyway); the catalogue is read afresh once a day
  fetch [--env=F]    on GitHub: that bundle and the state of the runs before into RECORDER_DATA; the settings the
                     reading needs (RECORDER_GAMES, AOV_WIKI, ...) are appended to F (GITHUB_ENV)
  store --account=N --videos=ID,ID
                     on GitHub, after the job of one YouTube account: what it read of those videos
                     -> state/account-N.tar.gz, for the job that builds the fills and for the next run
  store              on GitHub, once the accounts are done: the fills (patches.jsonl and the lists beside it)
                     -> outbox/latest.tar.gz and a copy named by the time, and everything the next run needs
                     -> state/state.tar.gz
  receive <folder>   on the server: the newest fills into the folder, for apply_fills.py (FILLS_PATCHES)

Nothing here writes to a game: apply_fills.py does, when a person runs it. The bucket's key comes from the environment
(r2.py) and is never printed.
"""

from __future__ import annotations

import datetime
import glob
import hashlib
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
# The state as the last job that built the fills left it, and what each account's job read after it. The state of a
# job that failed before the fills were built is still taken by the next run.
STATE = "state/state.tar.gz"
ACCOUNT_STATE = "state/account-{}.tar.gz"
ACCOUNTS = (1, 2, 3)
OUTBOX = "outbox/latest.tar.gz"
# Inside RECORDER_DATA: the games and the facts of the sending, as fetch leaves them.
BUNDLE = "bundle"
GAMES = os.path.join(BUNDLE, "games.json")
MANIFEST = os.path.join(BUNDLE, "manifest.json")
# Files of the readings that go back to the server.
RESULTS = ("patches.jsonl", "seat_conflicts.jsonl", "wrong_records.jsonl", "summary.json")
# Games sent longer ago than this are still read, with a warning: the server's timer may have stopped.
STALE_HOURS = 30
# Inside RECORDER_DATA of the sending machine: the day the catalogue was last read afresh, and the digest of the last
# bundle sent, so that a sending that would change nothing puts nothing.
CATALOGUE_DAY = "catalogue-day.txt"
SENT_DIGEST = "sent-digest.txt"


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


def _merge(archive: str, folder: str) -> int:
    """Extracts into the folder, keeping a file already there when it is as new or newer; returns the files taken."""
    work = tempfile.mkdtemp(prefix="aov-merge-")
    taken = 0
    try:
        for name in _unpack(archive, work):
            source, target = os.path.join(work, name), os.path.join(folder, name)
            if os.path.exists(target) and os.path.getmtime(target) >= os.path.getmtime(source):
                continue
            os.makedirs(os.path.dirname(target), exist_ok=True)
            shutil.move(source, target)
            taken += 1
    finally:
        shutil.rmtree(work, ignore_errors=True)
    return taken


def _files_under(base: str, relative: str) -> dict[str, str]:
    """{path relative to base: path} of every file under base/relative."""
    out = {}
    top = os.path.join(base, relative)
    for folder, _, names in os.walk(top):
        for n in names:
            path = os.path.join(folder, n)
            out[os.path.relpath(path, base).replace(os.sep, "/")] = path
    return out


def _read_text(name: str) -> str | None:
    try:
        with open(os.path.join(paths.DATA, name), encoding="utf-8") as handle:
            return handle.read().strip()
    except OSError:
        return None


def _write_text(name: str, text: str) -> None:
    os.makedirs(paths.DATA, exist_ok=True)
    with open(os.path.join(paths.DATA, name), "w", encoding="utf-8") as handle:
        handle.write(text + "\n")


def digest(files: dict[str, str]) -> str:
    """One hash of the names and bytes of the files."""
    out = hashlib.sha256()
    for name, path in sorted(files.items()):
        out.update(f"{name}\0{r2.file_hash(path)}\n".encode("utf-8"))
    return out.hexdigest()


def warm(found: list[dict]) -> int:
    """Reads the catalogue for the regions of the games, afresh on the first sending of a day, with every icon it
    names; returns how many icons could not be read."""
    import catalog

    day = catalog._today()
    catalog.REFRESH = _read_text(CATALOGUE_DAY) != day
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
    if catalog.REFRESH:
        _write_text(CATALOGUE_DAY, day)
    return unread


def send(bucket: r2.Bucket, force: bool = False) -> None:
    import catalog
    import export_games
    import games

    names = games.running()
    found = export_games.export(names) if names else []
    # Without games to read, nothing of the catalogue is needed.
    missing = warm(found) if found else 0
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
        if found:
            files.update(_files_under(paths.DATA, os.path.join("faces", "known")))
        # The manifest holds the time of the sending, so it does not count as a change.
        now = digest({k: v for k, v in files.items() if k != f"{BUNDLE}/manifest.json"})
        if not force and now == _read_text(SENT_DIGEST):
            print(f"{len(found)} games of {len(names)} running tournaments, unchanged since the last sending:"
                  " nothing sent")
            return
        size = _pack(os.path.join(work, "bundle.tar.gz"), files)
        bucket.put(INBOX, os.path.join(work, "bundle.tar.gz"))
        _write_text(SENT_DIGEST, now)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    print(f"sent {len(found)} games of {len(names)} running tournaments ({', '.join(names) or 'none'}),",
          f"{len(files)} files, {size / 1e6:.1f} MB; {missing} icons could not be read")


def fetch(bucket: r2.Bucket, env_file: str | None) -> None:
    work = tempfile.mkdtemp(prefix="aov-fetch-")
    kept = []
    try:
        if not bucket.get(INBOX, os.path.join(work, "bundle.tar.gz")):
            raise SystemExit("No games were sent yet: run `python exchange.py send` on the server.")
        _unpack(os.path.join(work, "bundle.tar.gz"), paths.DATA)
        # The newest copy of a reading wins, whichever state holds it.
        for key, label in [(STATE, "merged")] + [(ACCOUNT_STATE.format(a), f"account {a}") for a in ACCOUNTS]:
            if bucket.get(key, os.path.join(work, "state.tar.gz")):
                _merge(os.path.join(work, "state.tar.gz"), paths.DATA)
                kept.append(label)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    with open(os.path.join(paths.DATA, MANIFEST), encoding="utf-8") as handle:
        manifest = json.load(handle)
    age = (_now() - datetime.datetime.fromisoformat(manifest["sentAt"])).total_seconds() / 3600
    print(f"{manifest['games']} games of {', '.join(manifest['tournaments']) or 'no running tournament'},",
          f"sent {age:.1f} hours ago;", f"state of the runs before: {', '.join(kept)}" if kept else "first run")
    if age > STALE_HOURS and manifest["games"]:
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


def _kept_files(sent: list[dict]) -> dict[str, str]:
    """{name in the archive: path} of what is known of these games: their readings, the clock scans of their videos
    and the pick cards the reader could not name (faces.py)."""
    import games

    ids = {g["id"] for g in sent}
    videos = {games.video_id(g["content"].get("sourceUrl")) for g in sent} - {None}
    files = {f"out/unread/{i}.json": os.path.join(paths.OUT, "unread", f"{i}.json") for i in ids}
    for video in videos:
        for path in glob.glob(os.path.join(paths.CACHE, "scan", f"{video}_*")):
            files["cache/scan/" + os.path.basename(path)] = path
    for name, path in _files_under(paths.DATA, os.path.join("faces", "unread")).items():
        if name.split("/")[2] in ids:
            files[name] = path
    return {name: path for name, path in files.items() if os.path.isfile(path)}


def store_account(bucket: r2.Bucket, account: int, videos: set[str]) -> None:
    import games

    sent = [g for g in _sent_games() if games.video_id(g["content"].get("sourceUrl")) in videos]
    files = _kept_files(sent)
    summary = os.path.join(paths.OUT, f"summary-{account}.json")
    if os.path.isfile(summary):
        files[f"out/summary-{account}.json"] = summary
    if not files:
        print(f"account {account} read nothing to keep")
        return
    work = tempfile.mkdtemp(prefix="aov-store-")
    try:
        size = _pack(os.path.join(work, "state.tar.gz"), files)
        bucket.put(ACCOUNT_STATE.format(account), os.path.join(work, "state.tar.gz"))
    finally:
        shutil.rmtree(work, ignore_errors=True)
    print(f"readings of account {account} kept: {len(files)} files, {size / 1e6:.1f} MB")


def store(bucket: r2.Bucket) -> None:
    sent = _sent_games()
    # What the next run needs: what is known of the games still sent.
    state = _kept_files(sent)
    results = {f"out/{n}": os.path.join(paths.OUT, n) for n in RESULTS if os.path.isfile(os.path.join(paths.OUT, n))}
    # With the readings and pictures beside the fills, faces.py can show the owner the cards to name.
    results.update({name: path for name, path in state.items() if not name.startswith("cache/")})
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
        send(bucket, "--force" in argv[1:])
    elif argv[0] == "fetch":
        env_file = next((a.split("=", 1)[1] for a in argv[1:] if a.startswith("--env=")), None)
        fetch(bucket, env_file)
    elif argv[0] == "store":
        account = next((a.split("=", 1)[1] for a in argv[1:] if a.startswith("--account=")), None)
        if account:
            videos = next((a.split("=", 1)[1] for a in argv[1:] if a.startswith("--videos=")), "")
            store_account(bucket, int(account), {v for v in videos.split(",") if v})
        else:
            store(bucket)
    else:
        receive(bucket, argv[1])


if __name__ == "__main__":
    main(sys.argv[1:])
