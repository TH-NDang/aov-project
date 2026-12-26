"""Whether a spoken line fits the time its original had. frontend/apps/dubbing/src/model/fit.ts says the same."""

GAP = 0.12
EASY = 1.12
"""The fastest pace that still sounds natural; a slower take or a shorter text is looked for beyond it."""
LIMIT = 1.25
"""The fastest pace ever used. A line that is still too long runs into the next one and is cut there."""


def slot(lines: list[dict], index: int, total: float) -> float:
    """Seconds a line may take: up to the next line, not just to where the original stopped."""
    end = lines[index + 1]["start"] - GAP if index + 1 < len(lines) else total
    return max(0.2, end - lines[index]["start"])


def rate(duration: float, room: float) -> float:
    return round(min(LIMIT, max(1.0, duration / room)), 3)
