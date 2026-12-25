"""What Claude does with the words: sentences out of a stream of words, and their translation to length."""

import json
from collections.abc import Callable

from pydantic import BaseModel

from . import claude
from .config import LANGUAGES
from .voice import MOODS

BATCH = 30
WORDS = 400

GAME = """\
the narration of a Vietnamese video about the mobile game Liên Quân Mobile (Arena of Valor; RoV in Thailand, 傳說對決 in
Taiwan)"""

HEARD = """\
The Vietnamese comes from speech recognition: it has no punctuation, and names of heroes, items and abilities are often
misheard (a hero called "hà nê" may be Thane)."""

SENTENCES = f"""\
You cut {GAME} into lines for dubbing.

{HEARD}
You get the words, each with its number, and the pauses between them in seconds. Give the lines in order:
- first and last: the numbers of its first and last word. Every word belongs to exactly one line.
- vietnamese: the line as it was said, with punctuation, capitals and names put right. Change no other word.

A line is one sentence, or two very short ones that belong together. A long sentence is cut in two where a speaker would
breathe, best at a pause. Aim for 5 to 25 words a line."""

RULES = """\
You translate {game} so that it can be dubbed.

{heard} For every line give:
- vietnamese: the line as it was said, with punctuation, capitals and names put right. Change no other word.
- text: the translation into {language}, as a lively creator of that country would say it out loud. Use the names the
  game uses there. Write numbers the way they are spoken. It has to be said in the seconds given, so keep it about as
  long as the original when spoken.
- short: the same meaning in clearly fewer words, for when text turns out too long.
- mood: how the line is said, one of {moods}.

A line may be part of a sentence that goes on in the next line: translate it so that the lines still follow each other.
Return every line once, with its id."""


class Sentence(BaseModel):
    first: int
    last: int
    vietnamese: str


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
        for line in claude.ask(SENTENCES, question, Script).lines:
            last = min(max(line.last, next_), len(part) - 1)
            if next_ >= len(part) or not line.vietnamese.strip():
                continue
            lines.append({"start": part[next_][1], "end": part[last][2], "text": line.vietnamese.strip()})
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


def translate(lines: list[dict], language: str, wanted: set[str], done: Callable[[list[dict], int, int], None]) -> None:
    """Hands over the translated lines a batch at a time. Lines around the wanted ones go along as context."""
    rules = RULES.format(game=GAME, heard=HEARD, language=LANGUAGES[language], moods=", ".join(MOODS))
    asked = [line for line in lines if line["id"] in wanted]
    for at in range(0, len(asked), BATCH):
        batch = asked[at : at + BATCH]
        first, last = lines.index(batch[0]), lines.index(batch[-1])
        question = {
            "said_before": " ".join(line["text"] for line in lines[max(0, first - 6) : first]),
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
        done(answers, min(at + BATCH, len(asked)), len(asked))
