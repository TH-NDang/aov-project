"""
Photographs both ranking boards from top to bottom over adb, whatever the language of the game.

    python capture.py <new folder> --serial <phone> --package <game>

Open the full board first, on its rates table and with the third mode (Elite and up) chosen: README.md says where that
is. The script only drags the list and presses the button that swaps the two tables, and it leaves a folder that
read_run.py reads. It stops when the phone shows anything else, and it looks which app is in front before every touch: the
phone is someone's own, and they may pick it up at any moment.
"""

import argparse
import io
import json
import subprocess
import time
from collections.abc import Sequence
from pathlib import Path

import numpy as np
from PIL import Image

import board
from read_run import FOLDERS

# Where the page is dragged and where its swap button is, as parts of the picture; the same in every region.
DRAG_X, DRAG_FROM, DRAG_TO = 0.28, 0.86, 0.48
SWAP_AT = (0.866, 0.202)

SETTLE = 0.8
"""Seconds until the page rests after a drag."""
SWAP_WAIT = 3.0
MAX_PAGES = 80
MAX_REWINDS = 40
MAX_STEPS_BACK = 3
STILL = 4
"""Pixels a row may differ by in two pictures of a page that did not move."""
NOT_IN_FRONT = 9
"""What the phone's shell answers when another app came in front."""


def guarded(package: str, inputs: Sequence[str], lift: str) -> str:
    """One shell line that looks for the game in front before each input, and gives up at the first miss."""
    front = f"dumpsys window | grep mCurrentFocus | grep -qF ' {package}/'"
    first, *rest = inputs
    return "; ".join(
        [f"{front} || exit {NOT_IN_FRONT}; {first}"]
        + [f"{front} || {{ {lift}; exit {NOT_IN_FRONT}; }}; {line}" for line in rest]
    )


class Phone:
    def __init__(self, serial: str, package: str, adb: str = "adb"):
        self.command = [adb, "-s", serial]
        self.package = package
        self.glyphs = board.Glyphs.load()
        self.size = (0, 0)
        self.taken = b""

    def touch(self, *inputs: str, lift: str = "true") -> None:
        """Runs input commands, each only while the game is in front; `lift` takes back a finger already down."""
        done = subprocess.run(
            [*self.command, "shell", guarded(self.package, inputs, lift)], capture_output=True, timeout=60
        )
        if done.returncode == NOT_IN_FRONT:
            raise SystemExit(f"{self.package} is not in front any more: the capture stops here.")
        done.check_returncode()

    def look(self) -> list[board.Row]:
        """Takes a picture and reads its rows."""
        shot = subprocess.run([*self.command, "exec-out", "screencap", "-p"], check=True, capture_output=True, timeout=30)
        self.taken = shot.stdout
        picture = Image.open(io.BytesIO(self.taken)).convert("RGB")
        self.size = picture.size
        return board.read_board(np.asarray(picture).astype(np.int16), self.glyphs)

    def drag(self, start: float, stop: float) -> None:
        """Moves the page with the finger resting before it lifts, so that the page does not run on."""
        x = int(DRAG_X * self.size[0])
        ys = np.linspace(start * self.size[1], stop * self.size[1], 8).astype(int)
        moves = [f"input motionevent MOVE {x} {y}" for y in [*ys[1:], ys[-1], ys[-1]]]
        self.touch(
            f"input motionevent DOWN {x} {ys[0]}",
            *moves,
            f"input motionevent UP {x} {ys[-1]}",
            lift=f"input motionevent CANCEL {x} {ys[-1]}",
        )
        time.sleep(SETTLE)

    def forward(self) -> None:
        self.drag(DRAG_FROM, DRAG_TO)

    def back(self) -> None:
        self.drag(DRAG_TO, DRAG_TO + (DRAG_FROM - DRAG_TO) / 3)

    def rewind(self) -> None:
        x, height = int(DRAG_X * self.size[0]), self.size[1]
        self.touch(f"input swipe {x} {int(0.45 * height)} {x} {int(0.95 * height)} 120")
        time.sleep(2 * SETTLE)

    def swap(self) -> None:
        self.touch(f"input tap {int(SWAP_AT[0] * self.size[0])} {int(SWAP_AT[1] * self.size[1])}")
        time.sleep(SWAP_WAIT)


def lines_of(rows: list[board.Row]) -> dict[str, int]:
    """The figures of every whole row and where it stands."""
    return {" ".join(number.text for number in row.numbers): row.top for row in rows if row.whole}


def same_page(before: dict[str, int], after: dict[str, int]) -> bool:
    shared = before.keys() & after.keys()
    return bool(shared) and all(abs(before[line] - after[line]) <= STILL for line in shared)


def expect(rows: list[board.Row], which: str) -> dict[str, int]:
    if not rows or rows[0].board != which:
        raise SystemExit(f"The phone does not show the {which} board: open it and start again.")
    return lines_of(rows)


def walk(phone, which: str):
    """Every page of a board in order, each sharing a row with the one before; yields once the picture is taken."""
    before = expect(phone.look(), which)
    for _ in range(MAX_REWINDS):
        phone.rewind()
        now = expect(phone.look(), which)
        if same_page(before, now):
            break
        before = now
    else:
        raise SystemExit("The list never came to its top.")
    yield before

    for _ in range(MAX_PAGES):
        phone.forward()
        now = expect(phone.look(), which)
        for _ in range(MAX_STEPS_BACK):
            if before.keys() & now.keys():
                break
            phone.back()
            now = expect(phone.look(), which)
        else:
            if not before.keys() & now.keys():
                raise SystemExit("The list moved past rows no picture shows.")
        if same_page(before, now):
            return
        yield now
        before = now
    raise SystemExit("The list has no end.")


def capture(phone, out: Path) -> dict[str, int]:
    """Both boards into the folders the collector app uses, and the moment the capture began."""
    began = int(time.time() * 1000)
    pages = {}
    for folder, which in FOLDERS.items():
        if pages:
            phone.swap()
        (out / folder).mkdir(parents=True)
        for page, _ in enumerate(walk(phone, which), 1):
            (out / folder / f"{folder}-page-{page:02}.png").write_bytes(phone.taken)
            pages[which] = page
    (out / "run.json").write_text(json.dumps({"createdAt": began}) + "\n", encoding="utf-8")
    return pages


def main() -> None:
    arguments = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    arguments.add_argument("out", type=Path)
    arguments.add_argument("--serial", required=True, help="the phone, as `adb devices` names it")
    arguments.add_argument("--package", required=True, help="the game, such as com.garena.game.kgvn")
    arguments.add_argument("--adb", default="adb", help="the adb program when it is not on the path")
    options = arguments.parse_args()
    if options.out.exists():
        raise SystemExit(f"{options.out} exists already: give a new folder.")
    pages = capture(Phone(options.serial, options.package, options.adb), options.out)
    print(", ".join(f"{which}: {count} pictures" for which, count in pages.items()))


if __name__ == "__main__":
    main()
