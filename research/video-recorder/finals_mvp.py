"""Who a broadcast names the best player of a final (FMVP, Finals MVP), from the frames of the award ceremony.

The award and the name stand together on a caption ("FINAL MVP", under it "SRY"), or some seconds apart: a cheque reads
"FMVP OF PRO LEAGUE" while the stage behind it shows "DEAWWY" in large letters before and after. So the frames near one
that names the award are read for the names of the two teams' players. A frame with several players is their line-up or
a table and tells nothing.
"""

from __future__ import annotations

import re
from collections import Counter, defaultdict
from difflib import SequenceMatcher

import hero_names
import observer_panel

# Seconds around a frame that names the award in which a name belongs to it.
AROUND = 30
# A name counts this many frames when the award stands on the same frame.
TOGETHER = 3
# Frames (counted so) the player needs, and how many times those of the next one, to be sure.
ENOUGH, AHEAD = 3, 2
# Frames that have to show the name itself. The award's own caption or cheque stands for seconds; the sign a fan holds up
# ("FMVP SINDHU") passes within a frame or two.
SEEN = 3
# How close a line has to be to a name; a name of up to SHORT letters has to read exactly.
CLOSE, SHORT = 0.8, 4

# Where no name reads well, how close the best reading of a longer one has to be to propose its player, and how far
# ahead of the next player's: the outlined type of a stage reads "TEAWWV" for Deawwy.
LIKELY, APART = 0.6, 0.1
# What else is written large on a cheque or a stage: a part of these ("AMPION") is not a name.
STAGE = ("championship", "champions", "runnerup", "thirdplace", "proleague", "premierleague", "starleague",
         "grandfinal")
# The least height of a line that counts, as a share of the frame's: the names on the shirts of players who stand in
# line for a photograph are smaller, and none of them is the one the award goes to.
LEAST = 0.033

# The award as broadcasts write it, on text without accents and in small letters. The large type of cheques and stages
# reads E for F, Y for V and D, E or F for P. The MVP of a game, of a week or of the regular season is another award.
# A cheque held at an angle loses its first letters ("VP OF PRO LEAGUE"): there the league's name tells the award.
AWARD = re.compile(r"\b[fe]\s?m[vy][pfed](?=\b|of)|\bfina[li]s?\s?m[vy][pfed]\b"
                   r"|\bm[vy][pfed] of (?:the )?(?:grand )?finals?\b|\b\w{0,4}vp o[fr] pro\b"
                   r"|\bm[vy][pfed] (?:tran )?chung ket\b|決賽\s?m[vy][pfed]")
# Its two words on two lines, where the cut may fall inside the first one ("FINAL", "LS MVP LITING").
FINAL, BEST = re.compile(r"(?:grand )?fina[li]?s?"), re.compile(r"\W*[il]{0,2}s?\s?m[vy][pfed]\b")
# The same in narrow heavy type, which the reader gives as "FINALIMMP" or "RNAL MINP": on a line's letters alone.
HEAVY = re.compile(r"[a-z]{0,2}nals?[a-z]{0,2}m[a-z]{0,2}p")
# Words of the card of a game's best player and of its numbers.
GAME = re.compile(r"\bk ?/ ?d ?/ ?a\b|\bkda\b|\bhighlights?\b|\bpoints?\b|\bmvp of the game\b")
# Words that stand beside the name on a caption or a stage and are no part of it.
BESIDE = re.compile(r"\b(?:grand|finals?|[fe]?m[vy][pfed]|of|the)\b|[|:«»<>]", re.IGNORECASE)


def large(lines, height: int) -> list:
    """The lines large enough to be a caption, a cheque or the stage."""
    return [line for line in lines if line.box[3] >= LEAST * height]


def names_award(lines) -> bool:
    """Whether the frame names the award of the final's best player. Its two words may stand on two lines."""
    texts = [hero_names.key(line.text) for line in lines]
    if any(AWARD.search(text) or HEAVY.fullmatch(hero_names.compact(text)) for text in texts):
        return True
    words = [line for line, text in zip(lines, texts) if FINAL.fullmatch(text)]
    return any(_beside(word, line) for word in words for line, text in zip(lines, texts) if BEST.match(text))


def _beside(a, b) -> bool:
    """Whether the second line stands right of the first or right under it."""
    ax, ay, aw, ah = a.box
    bx, by, bw, bh = b.box
    right = abs((ay + ah / 2) - (by + bh / 2)) < ah / 2 and -ah < bx - (ax + aw) < 3 * ah
    under = -ah / 2 < by - (ay + ah) < ah and bx < ax + aw and ax < bx + bw
    return right or under


def _is_name(text: str, player: dict) -> bool:
    """Whether the text is the player's name or alias, with or without a team's tag in front."""
    for name in [player["name"], *(player.get("names") or [])]:
        want = hero_names.compact(name)
        for part in {text, *text.split(maxsplit=1)[1:]}:
            got = hero_names.compact(part)
            if want and got == want and len(want) > 1:
                return True
            if len(want) > SHORT and SequenceMatcher(None, got, want, autojunk=False).ratio() >= CLOSE:
                return True
    return False


def named(lines, people: list[dict]) -> dict[str, str]:
    """The players the frame names, by id, with the text read. A person of two players' likeness is nobody."""
    found = {}
    for line in lines:
        text = " ".join(BESIDE.sub(" ", line.text).split())
        if not text:
            continue
        player, _ = observer_panel.player_of(text, people)
        if player and _is_name(text, player):
            found.setdefault(player["id"], text)
    return found


def likely(frames, people: list[dict]) -> tuple[str, str, float] | None:
    """The player whose name some line comes closest to, with the text and the second, when no other one is about as
    close; never one with a short name, which too much looks like."""
    best: dict[str, tuple[float, str, float]] = {}
    for t, lines in frames:
        if len(named(lines, people)) > 1:
            continue
        for line in lines:
            got = hero_names.compact(line.text)
            if len(got) <= SHORT or any(got in word or word in got for word in STAGE):
                continue
            for player in people:
                for name in [player["name"], *(player.get("names") or [])]:
                    want = hero_names.compact(name)
                    if len(want) > SHORT:
                        close = SequenceMatcher(None, got, want, autojunk=False).ratio()
                        if close > best.get(player["id"], (0,))[0]:
                            best[player["id"]] = close, line.text, t
    order = sorted(best.items(), key=lambda item: -item[1][0])
    if not order or order[0][1][0] < LIKELY or len(order) > 1 and order[0][1][0] - order[1][1][0] < APART:
        return None
    player, (_, text, t) = order[0]
    return player, text, t


def hint(lines, people: list[dict]) -> str | None:
    """What makes a frame worth a closer look around it: "award", or "name" when it names one player and is not the card
    of a game. The caption of the award may be read without its heavy title, or fall between two frames."""
    if names_award(lines):
        return "award"
    if any(GAME.search(hero_names.key(line.text)) for line in lines):
        return None
    return "name" if len(named(lines, people)) == 1 else None


def told(people: list[dict], tournament: str) -> list[dict]:
    """The players a name on the stage can tell: not one named like a word of the tournament ("Summer" of the RoV Pro
    League 2026 Summer), which its logo shows all the time."""
    words = {hero_names.compact(word) for word in tournament.split()}
    return [p for p in people if hero_names.compact(p["name"]) not in words]


def award_of(frames, people: list[dict]) -> dict | None:
    """The best player of the final on frames (second, lines), or None when no frame names the award.

    Returns playerId and the text its name was read as, the seconds of the award and of the name, and whether it is
    sure; a player whose name only resembles what was read is never sure, and playerId is None when there is none."""
    awards = [t for t, lines in frames if names_award(lines)]
    if not awards:
        return None
    near = [(t, lines) for t, lines in frames if min(abs(t - award) for award in awards) <= AROUND]
    votes, texts, seen = Counter(), defaultdict(Counter), defaultdict(list)
    for t, lines in near:
        players = named(lines, people)
        if len(players) != 1:
            continue
        (player, text), = players.items()
        votes[player] += TOGETHER if t in awards else 1
        texts[player][text] += 1
        seen[player].append(t)
    result = {"playerId": None, "text": None, "sure": False, "awardAt": awards, "nameAt": [], "votes": dict(votes)}
    if not votes:
        close = likely(near, people)
        return {**result, "playerId": close[0], "text": close[1], "nameAt": [close[2]]} if close else result
    (first, most), *rest = votes.most_common(2)
    return {**result, "playerId": first, "text": texts[first].most_common(1)[0][0], "nameAt": seen[first],
            "sure": len(seen[first]) >= SEEN and most >= ENOUGH and most >= AHEAD * (rest[0][1] if rest else 0)}
