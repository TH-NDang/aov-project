"""What Claude does with the words: sentences out of a stream of words, and their translation to length."""

import json
from collections.abc import Callable

from pydantic import BaseModel

from . import claude, names
from .config import LANGUAGES
from .voice import MOODS

BATCH = 30
WORDS = 400

GAME = """\
the narration of a Vietnamese video about the mobile game Liên Quân Mobile (Arena of Valor; RoV in Thailand, 傳說對決 in
Taiwan)"""

SENTENCES = """\
You write down {game}, cut into lines for dubbing.

You get what a speech recogniser heard: the words, each with its number, and the pauses between them in seconds. It
gives no punctuation, and it writes what it does not know the way it sounds in Vietnamese, or as a plain word that is
near. English words, names and letters said one by one come out worst: "đam" is dame (damage), "tanh" is tank, "phích" is
fix, "xe mi" is semi, "gom bô" is combo, "đấu tranh" and "ranh đơn" are đấu rank and rank đơn, "abeta" is out meta,
"q c" is Q&A, "mắt rọt" is Nakroth, "em p" may be em FPT. "Chiêu" comes out as "chương", "chiều" or "chữ". Read the whole
text first: what is said once clearly tells what the same sounds are elsewhere.

Give the lines in order:
- first and last: the numbers of its first and last word. Every word belongs to exactly one line.
- vietnamese: the line as the narrator said it, the way a careful Vietnamese editor would put it in subtitles.
- unsure: the words of `vietnamese` that you guessed at and a person should listen to again, such as a name that could
  just as well be another one. Leave it empty when what was said is clear; most lines are.

How to write `vietnamese`:
- Punctuation and capitals as in good Vietnamese. Keep every word that was said, slang and filler too; do not polish.
- Names as in the list below, where what was heard sounds like one of them and it makes sense there. The list is there
  to spell by, not to choose from: where plain Vietnamese fits what was heard, it is plain Vietnamese ("mườn mà" is
  "mượt mà", not a name). A name that is not in the list, of a player or a host, is written as it sounds.
- Teams and tournaments the way they were said: "Saigon Phantom" stays that, and letters become the short name, "SGP".
- Numbers in digits, the way the game shows them: "Phút 12", "15:30", "130 máu", "4.500 vàng", "1,5 giây", "40%",
  "thắng 3-0", "BO7", "S4 2026", "AIC 2026", "chiêu 1", "chiêu 3-2". A number that only counts one or two things or
  belongs to a saying stays a word: "một ván nữa", "hai anh em", "năm nay".

A line is one sentence, or two very short ones that belong together. A long sentence is cut in two where a speaker would
breathe, best at a pause. Aim for 5 to 25 words a line.

{names}"""

RULES = """\
You translate {game} so that it can be dubbed.

For every line give:
- vietnamese: the line as it was said. It comes from speech recognition: put wrong punctuation, capitals and names right
  and change no other word.
- text: the translation into {language}, as a lively creator of that country would say it out loud. It has to be said in
  the seconds given, so keep it about as long as the original when spoken. Write numbers the way they are spoken.
- short: the same meaning in clearly fewer words, for when text turns out too long.
- mood: how the line is said, one of {moods}.

`names` has what the game calls the heroes, items and words of these lines in that country. Use them where a line means
them, a nickname included, and call the same thing by the same name in every line. Names of teams, tournaments and
people stay as they are.
`translated_before` is how the lines just before these were translated: go on in the same voice and with the same names.
A line may be part of a sentence that goes on in the next line: translate it so that the lines still follow each other.
Return every line once, with its id."""


class Sentence(BaseModel):
    first: int
    last: int
    vietnamese: str
    unsure: list[str]


class Script(BaseModel):
    lines: list[Sentence]


class Line(BaseModel):
    id: str
    vietnamese: str
    text: str
    short: str
    mood: str


class Answer(BaseModel):
    lines: list[Line]


Word = tuple[str, float, float]
"""What was said, from when, to when."""


def sentences(words: list[Word], done: Callable[[int, int], None]) -> list[dict]:
    """Lines that are sentences. Pauses alone cut them wrongly: a lively narrator runs one sentence into the next."""
    rules = SENTENCES.format(game=GAME, names=names.sheet())
    lines: list[dict] = []
    at = 0
    while at < len(words):
        part = words[at : at + WORDS]
        if at + WORDS < len(words):
            # Cut at the longest pause of the last quarter, so that no sentence is split between two questions.
            tail = range(WORDS * 3 // 4, len(part))
            part = part[: max(tail, key=lambda i: part[i][1] - part[i - 1][2])]
        question = " ".join(
            f"{number}:{word}" + (f" ({gap:.1f}s)" if (gap := _gap(part, number)) >= 0.2 else "")
            for number, (word, _, _) in enumerate(part)
        )
        next_ = 0
        for line in claude.ask(rules, question, Script).lines:
            last = min(max(line.last, next_), len(part) - 1)
            if next_ >= len(part) or not line.vietnamese.strip():
                continue
            text = line.vietnamese.strip()
            unsure = [words for words in line.unsure if words and words in text]
            lines.append({"start": part[next_][1], "end": part[last][2], "text": text, "unsure": unsure})
            next_ = last + 1
        if next_ < len(part):  # words left out of the answer are kept as they were heard
            lines.append(
                {"start": part[next_][1], "end": part[-1][2], "text": " ".join(word for word, _, _ in part[next_:])}
            )
        at += len(part)
        done(at, len(words))
    return lines


def _gap(words: list[Word], index: int) -> float:
    return words[index + 1][1] - words[index][2] if index + 1 < len(words) else 0


def translate(
    lines: list[dict],
    language: str,
    wanted: set[str],
    done: Callable[[list[dict], int, int], None],
    before: dict[str, str] | None = None,
) -> None:
    """Hands over the translated lines a batch at a time. Lines around the wanted ones go along as context, and so do
    their translations, in `before` by the id of the line, so that a name stays the same from one batch to the next."""
    rules = RULES.format(game=GAME, language=LANGUAGES[language], moods=", ".join(MOODS))
    asked = [line for line in lines if line["id"] in wanted]
    translated = dict(before or {})
    for at in range(0, len(asked), BATCH):
        batch = asked[at : at + BATCH]
        first, last = lines.index(batch[0]), lines.index(batch[-1])
        lead = lines[max(0, first - 6) : first]
        question = {
            "names": names.abroad(" ".join(line["text"] for line in [*lead, *batch]), language),
            "said_before": " ".join(line["text"] for line in lead),
            "translated_before": " ".join(translated[line["id"]] for line in lead if translated.get(line["id"])),
            "said_after": " ".join(line["text"] for line in lines[last + 1 : last + 4]),
            "lines": [
                {"id": line["id"], "seconds": round(line["end"] - line["start"], 1), "vietnamese": line["text"]}
                for line in batch
            ],
        }
        answer = claude.ask(rules, json.dumps(question, ensure_ascii=False), Answer)
        known = {line["id"] for line in batch}
        answers = [line.model_dump() for line in answer.lines if line.id in known]
        for line in answers:
            if line["mood"] not in MOODS:
                line["mood"] = "clear"
            translated[line["id"]] = line["text"]
        done(answers, min(at + BATCH, len(asked)), len(asked))
