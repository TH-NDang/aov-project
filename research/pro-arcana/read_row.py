"""Read the arcana row of a Chuẩn bị screenshot: each slot's color and tier from pixels.

The row sits under the "Đặc tính cơ bản Ngọc" panel, after the level ring: round icons, red, purple or teal, with a
gold tier numeral (I, II, III) at their foot and a count ("x10") under them. Positions are screen fractions, measured
on the owner's 2000x900 and 2247x1011 screenshots of Chuẩn bị.
"""

import colorsys
import re

from PIL import Image

ROW = (0.575, 0.625)  # the icons' discs
SPAN = (0.645, 0.875)  # after the level ring, before the eye button
NUMERAL_ROWS = (0.626, 0.629, 0.632, 0.635, 0.638)
HUES = {
    "RED": lambda hue: hue > 330 or hue < 20,
    "PURPLE": lambda hue: 250 <= hue <= 310,
    "GREEN": lambda hue: 165 <= hue <= 210,
}


def color_of(r, g, b):
    hue, saturation, value = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    if saturation <= 0.45 or value <= 0.3:
        return None
    return next((color for color, test in HUES.items() if test(hue * 360)), None)


def tier_at(pixels, width, height, x):
    """Bright gold strokes across the numeral at the icon's foot: one per tier."""
    best = 0
    for fraction in NUMERAL_ROWS:
        y = int(fraction * height)
        strokes, inside = 0, False
        for px in range(int((x - 0.012) * width), int((x + 0.012) * width) + 1):
            r, g, b = pixels[px, y][:3]
            bright = (r + g + b) / 3 > 150 and r > 150 and g > 120
            strokes += bright and not inside
            inside = bright
        best = max(best, strokes)
    return best if 1 <= best <= 3 else None


def slots(image):
    """The row's slots left to right: {"x", "color", "tier"} (tier None when its numeral was not read)."""
    image = image.convert("RGB")
    width, height = image.size
    pixels = image.load()
    rows = range(int(ROW[0] * height), int(ROW[1] * height))
    runs, current = [], None
    for x in range(int(SPAN[0] * width), int(SPAN[1] * width)):
        colors = [color_of(*pixels[x, y]) for y in rows]
        hits = [c for c in colors if c]
        if len(hits) > 0.35 * len(colors):
            if current is None:
                current = [x, x, {}]
            current[1] = x
            for color in hits:
                current[2][color] = current[2].get(color, 0) + 1
        elif current is not None:
            runs.append(current)
            current = None
    if current is not None:
        runs.append(current)
    found = []
    for start, end, colors in runs:
        if (end - start) / width < 0.02:
            continue
        x = (start + end) / 2 / width
        found.append({"x": round(x, 4), "color": max(colors, key=colors.get), "tier": tier_at(pixels, width, height, x)})
    return found


COUNT = re.compile(r"^[x×X]\s*(\d{1,2})$")


def counts_from_row(row, found):
    """Each slot's count from the app's OCR of the row ("0.674 0.653 x5"), by the nearest x under the icon."""
    readings = []
    for entry in row or []:
        parts = entry.split(" ", 2)
        if len(parts) == 3 and (match := COUNT.match(parts[2].strip())):
            readings.append((float(parts[0]), float(parts[1]), int(match.group(1))))
    for slot in found:
        near = [r for r in readings if abs(r[0] - slot["x"]) < 0.02 and 0.63 < r[1] < 0.68 and 1 <= r[2] <= 10]
        slot["count"] = min(near, key=lambda r: abs(r[0] - slot["x"]))[2] if near else None
    return found


def read(path, row=None):
    with Image.open(path) as image:
        return counts_from_row(row, slots(image))
