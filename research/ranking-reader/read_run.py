"""
Turns one run of the collector app's "Thống kê" task into the import body of a ranking snapshot (ADR-025).

    python read_run.py <run folder or zip> --region VN --out ranking-manifest.json

Every hero shows on several pictures because the pages overlap; a value is taken when its readings agree and is left
for review when they do not, when a glyph or a portrait is unsure, or when no picture shows it.
"""

import argparse
import hashlib
import json
import re
import sys
import tempfile
import zipfile
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path

import numpy as np
from PIL import Image

import board

# The portraits are the game's, so they are not in git: they come with the private source collection of the reading tools.
FACES = board.HERE / "faces.png"
PULL = (
    "pull the pictures of the reading tools first: pnpm sources:sync pull --collection anh-cong-cu-doc-anh "
    "--to ../../../research --apply, in frontend/apps/admin-aov"
)
ROLES = board.HERE / "roles"

FOLDERS = {"ty-le-dau-hang-tinh-anh": "RATES", "chi-so-dau-hang-tinh-anh": "FIGURES"}
MODE = "RANKED_ELITE"
# The third mode of the board as each region's game writes it: the rank between Diamond and the one with stars alone.
MODE_LABELS = {
    "VN": "Đấu hạng (Tinh Anh trở lên)",
    "TH": "โหมดจัดอันดับ (ระดับ Commander ขึ้นไป)",
    "ID": "Ranked (Master dan atas)",
    "TW": "排位賽（星耀以上）",
}
# The board sums up the seven days before the day it was updated, as its own "?" says.
BOARD_DAYS = 7
ZONES = {"VN": "Asia/Ho_Chi_Minh", "TH": "Asia/Bangkok", "TW": "Asia/Taipei", "ID": "Asia/Jakarta"}

# Heroes whose forms share one portrait; the role under the name tells them apart (ADR-024).
FORMS = {"flowborn-marksman": "MARKSMAN", "flowborn-mage": "MAGE"}


@dataclass
class Picture:
    path: Path
    board: str
    page: int


@dataclass
class Reading:
    number: board.Number
    picture: Picture


@dataclass
class Hero:
    code: str
    roles: Counter = field(default_factory=Counter)
    places: dict[str, list[tuple[int, int]]] = field(default_factory=lambda: defaultdict(list))
    readings: dict[str, list[Reading]] = field(default_factory=lambda: defaultdict(list))


class Faces:
    """The stored portraits, and the hero a portrait belongs to."""

    def __init__(self, stored: dict[str, np.ndarray]):
        self.codes = list(stored)
        self.faces = np.stack([stored[code] for code in self.codes])

    @classmethod
    def load(cls, path=FACES):
        if not path.exists():
            raise FileNotFoundError(f"{path.name} is missing: {PULL}")
        sheet = np.asarray(Image.open(path).convert("RGB"), dtype=np.float32) / 255
        size, across = board.FACE_SIZE, sheet.shape[1] // board.FACE_SIZE
        codes = json.loads(path.with_suffix(".json").read_text(encoding="utf-8"))

        def tile(i: int) -> np.ndarray:
            top, left = i // across * size, i % across * size
            return sheet[top : top + size, left : left + size]

        return cls({code: tile(i) for i, code in enumerate(codes)})

    def find(self, face: np.ndarray, role: str | None) -> tuple[str | None, float]:
        """The hero of a portrait, or none when no stored one is near enough or two are about as near."""
        far = np.abs(self.faces - face).mean((1, 2, 3))
        order = far.argsort()
        nearest = self.codes[order[0]]
        if nearest in FORMS:
            nearest = next((code for code, own in FORMS.items() if own == role), None)
        second = next(i for i in order[1:] if not (self.codes[order[0]] in FORMS and self.codes[i] in FORMS))
        sure = far[order[0]] <= board.SURE_FACE and far[second] >= board.CLEAR_FACE * far[order[0]]
        return (nearest if sure else None), float(far[order[0]])


class Roles:
    def __init__(self, stored: dict[str, np.ndarray]):
        self.stored = stored

    @classmethod
    def load(cls, region: str):
        path = ROLES / f"{region}.npz"
        with np.load(path) as file:
            return cls({name: file[name] for name in file.files})

    def read(self, picture: np.ndarray | None) -> str | None:
        if picture is None:
            return None
        far = {
            name: board.apart(stored, picture) for name, stored in self.stored.items() if stored.shape == picture.shape
        }
        return min(far, key=far.get) if far else None


def pictures_of(folder: Path) -> list[Picture]:
    """The run's pictures of the two boards, wherever the collector put them, in the order they were taken."""
    found = []
    for path in folder.rglob("*.png"):
        page = re.search(r"-page-(\d+)\.png$", path.name)
        if page and path.parent.name in FOLDERS:
            found.append(Picture(path, FOLDERS[path.parent.name], int(page[1])))
    return sorted(found, key=lambda picture: (picture.board != "RATES", picture.page))


def number_of(metric: str, text: str) -> float | None:
    """`130.189,10` or `130,189.10`: the last mark splits the decimals, the page always shows two."""
    match = re.fullmatch(r"(\d{1,3}(?:([.,])\d{3})*|\d+)([.,])(\d\d)(%?)", text)
    if not match or match[2] == match[3] or (match[5] == "%") != metric.endswith("_RATE"):
        return None
    return float(re.sub(r"[.,]", "", match[1]) + "." + match[4])


def fits(metric: str, text: str) -> bool:
    value = number_of(metric, text)
    return value is not None and (not metric.endswith("_RATE") or value <= 100)


def readable(row: board.Row) -> bool:
    """Whether every figure of a line can be one; a line fading out at the top of the list reads as loose glyphs."""
    return all(m == "TIER" or fits(m, n.text) for m, n in zip(board.COLUMNS[row.board], row.numbers))


def read(
    pictures: list[Picture], faces: Faces, roles: Roles, glyphs: board.Glyphs
) -> tuple[dict[str, Hero], list[str]]:
    """Every hero of the run with all its readings, and what went wrong on the way."""
    heroes: dict[str, Hero] = {}
    problems = []
    known: set[str] = set()
    unknown: list[tuple[str, str]] = []
    for picture in pictures:
        rows = board.read_board(board.load(picture.path), glyphs)
        if not rows:
            problems.append(f"{picture.path.name}: no figures found")
        for position, row in enumerate(rows):
            if row.board != picture.board:
                problems.append(f"{picture.path.name}: shows the other board")
                break
            if row.face is None:
                continue
            role = roles.read(row.role)
            code, far = faces.find(row.face, role)
            if code is None:
                if not row.sure or not readable(row):
                    continue
                figures = " ".join(number.text for number in row.numbers)
                unknown.append((figures, f"{picture.path.name}, row {position + 1}: unknown portrait ({far:.3f})"))
                continue
            hero = heroes.setdefault(code, Hero(code))
            if role:
                hero.roles[role] += 1
            hero.places[row.board].append((picture.page, position))
            # A line with a covered or cut figure cannot be laid onto the columns, so none of it is used.
            if row.whole:
                known.add(" ".join(number.text for number in row.numbers))
                for metric, number in zip(board.COLUMNS[row.board], row.numbers):
                    hero.readings[metric].append(Reading(number, picture))
    # A portrait half faded at the top of one picture is no loss when another picture shows the same line in full.
    problems += [f"{where}: {figures}" for figures, where in unknown if figures not in known]
    return heroes, problems


def settle(metric: str, readings: list[Reading]) -> tuple[Reading | None, str | None]:
    """The reading to keep and why it needs a look, if it does."""
    good = [r for r in readings if fits(metric, r.number.text) and r.number.distance <= board.SURE_GLYPH]
    if not good:
        nearest = min(readings, key=lambda r: r.number.distance) if readings else None
        return nearest, "Không ảnh nào đọc được rõ."
    votes = Counter(r.number.text for r in good)
    text, most = votes.most_common(1)[0]
    best = min((r for r in good if r.number.text == text), key=lambda r: r.number.distance)
    if len(votes) > 1 and most <= sum(votes.values()) / 2:
        return best, "Các ảnh đọc khác nhau: " + ", ".join(votes) + "."
    return best, None


def value_of(metric: str, readings: list[Reading], ids: dict[Path, str]) -> dict:
    kept, doubt = settle(metric, readings)
    text = kept.number.text if kept and fits(metric, kept.number.text) else None
    source = None
    if kept:
        left, top, right, bottom = kept.number.box
        source = {"imageId": ids[kept.picture.path], "x": left, "y": top, "width": right - left, "height": bottom - top}
    return {
        "metric": metric,
        "number": number_of(metric, text) if text else None,
        "readText": kept.number.text[:40] if kept else None,
        "needsReview": doubt is not None or text is None,
        "note": doubt or (None if text else "Không có trên ảnh nào."),
        "source": source,
    }


def order_of(heroes: dict[str, Hero], which: str) -> dict[str, int]:
    """The board's own order: a hero's first place among the pictures."""
    seen = {code: min(hero.places[which]) for code, hero in heroes.items() if hero.places[which]}
    return {code: position + 1 for position, code in enumerate(sorted(seen, key=seen.get))}


def checks(entries: list[dict]) -> list[str]:
    """What the whole board must add up to: ten heroes picked in every match, half of them winning."""
    found = []
    rates = {}
    for entry in entries:
        by_metric = {value["metric"]: value["number"] for value in entry["values"]}
        if by_metric.get("PICK_RATE") is not None and by_metric.get("WIN_RATE") is not None:
            rates[entry["heroCode"]] = (by_metric["PICK_RATE"], by_metric["WIN_RATE"])
    picked = sum(pick for pick, _ in rates.values())
    won = sum(pick * win for pick, win in rates.values()) / picked if picked else 0
    if not 985 <= picked <= 1015:
        found.append(f"Pick rates add up to {picked:.2f}%, expected about 1000%: heroes are missing or misread.")
    if not 49 <= won <= 51:
        found.append(f"The average win rate by picks is {won:.2f}%, expected about 50%.")

    damage = [
        (entry["figuresPosition"], value["number"], entry["heroCode"])
        for entry in entries
        for value in entry["values"]
        if value["metric"] == "DAMAGE_DEALT" and value["number"] is not None and entry["figuresPosition"]
    ]
    damage.sort()
    for (_, before, _), (_, after, code) in zip(damage, damage[1:]):
        if after > before:
            found.append(f"{code}: damage {after} is above the row before it ({before}), the board is sorted by it.")
    return found


def started_at(folder: Path) -> datetime | None:
    run = next(folder.rglob("run.json"), None)
    if run is None:
        return None
    created = json.loads(run.read_text(encoding="utf-8")).get("createdAt")
    return datetime.fromtimestamp(created / 1000, timezone.utc) if created else None


def period_before(updated: date) -> str:
    """The days a board updated on that day sums up, as Admin shows them."""
    first, last = updated - timedelta(days=BOARD_DAYS), updated - timedelta(days=1)
    return f"{first:%d/%m/%Y} đến {last:%d/%m/%Y}"


def snapshot_of(
    folder: Path,
    region: str,
    names: dict[str, str],
    captured: datetime | None = None,
    updated: date | None = None,
) -> tuple[dict, list[str]]:
    pictures = pictures_of(folder)
    if not pictures:
        raise SystemExit(f"No pictures of the ranking boards in {folder}")
    heroes, problems = read(pictures, Faces.load(), Roles.load(region), board.Glyphs.load())

    ids = {picture.path: hashlib.sha256(picture.path.read_bytes()).hexdigest() for picture in pictures}
    sizes = {picture.path: Image.open(picture.path).size for picture in pictures}
    places = {which: order_of(heroes, which) for which in ("RATES", "FIGURES")}
    entries = []
    for code in sorted(heroes, key=lambda code: (places["RATES"].get(code, 999), places["FIGURES"].get(code, 999))):
        hero = heroes[code]
        entries.append(
            {
                "heroCode": code,
                "nameOnScreen": names.get(code, code),
                "roleOnScreen": FORMS.get(code) or hero.roles.most_common(1)[0][0],
                "ratesPosition": places["RATES"].get(code),
                "figuresPosition": places["FIGURES"].get(code),
                "values": [
                    value_of(metric, hero.readings[metric], ids)
                    for metrics in board.COLUMNS.values()
                    for metric in metrics
                    if metric != "TIER"
                ],
            }
        )

    at = captured or started_at(folder)
    if at is None:
        raise SystemExit("The run has no run.json: pass the moment it was captured with --captured")
    zone = timezone(timedelta(hours=8 if region == "TW" else 7))
    local = at.astimezone(zone)
    note = None
    if updated:
        # The figures belong to the day the game worked them out, which can be days before the pictures.
        note = f"Chụp ngày {local:%d/%m/%Y}."
        local = datetime.combine(updated, time(12), zone)
        at = local.astimezone(timezone.utc)
    snapshot = {
        "code": f"{region.lower()}-ranked-elite-{local:%Y%m%d-%H%M}",
        "regionCode": region,
        "modeCode": MODE,
        "modeLabel": MODE_LABELS.get(region, MODE_LABELS["VN"]),
        "periodLabel": period_before(updated) if updated else None,
        "capturedAt": at.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "sourceTimeZone": ZONES[region],
        "sourceRun": folder.name,
        "sourceNote": note,
        "images": [
            {
                "imageId": ids[picture.path],
                "board": picture.board,
                "pageNo": picture.page,
                "fileName": picture.path.name,
                "width": sizes[picture.path][0],
                "height": sizes[picture.path][1],
            }
            for picture in pictures
        ],
        "heroes": entries,
    }
    return snapshot, problems + checks(entries)


def main() -> None:
    arguments = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    arguments.add_argument("run", type=Path)
    arguments.add_argument("--region", required=True, choices=sorted(ZONES))
    arguments.add_argument("--out", type=Path, default=Path("ranking-manifest.json"))
    arguments.add_argument("--names", type=Path, help="JSON of {hero code: name in the game}")
    arguments.add_argument("--captured", type=datetime.fromisoformat, help="when the run has no run.json")
    arguments.add_argument("--updated", type=date.fromisoformat, help="the day the game says it updated the board")
    options = arguments.parse_args()

    names = json.loads(options.names.read_text(encoding="utf-8")) if options.names else {}
    with tempfile.TemporaryDirectory() as unpacked:
        folder = options.run
        if zipfile.is_zipfile(folder):
            with zipfile.ZipFile(folder) as archive:
                archive.extractall(unpacked)
            folder = Path(unpacked)
        snapshot, problems = snapshot_of(folder, options.region, names, options.captured, options.updated)
        if folder != options.run:
            snapshot["sourceRun"] = options.run.stem

    manifest = {"capturedOn": snapshot["capturedAt"][:10], "snapshot": snapshot}
    options.out.write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    waiting = [
        (hero["heroCode"], value["metric"], value["note"])
        for hero in snapshot["heroes"]
        for value in hero["values"]
        if value["needsReview"]
    ]
    print(f"{len(snapshot['heroes'])} heroes, {len(snapshot['images'])} pictures, {len(waiting)} values to review")
    for line in problems:
        print("!", line)
    for code, metric, note in waiting:
        print("?", code, metric, note)
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
