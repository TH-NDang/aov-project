"""What Claude does with the words: sentences out of a stream of words, and their translation to length."""

import json
import re
from collections.abc import Callable

from pydantic import BaseModel

from . import claude, names
from .config import LANGUAGES, UNSPACED
from .voice import MOODS

BATCH = 30
WORDS = 1000
"""How many words are written down at once: about five minutes, so that one place helps with another."""

GAME = """\
the narration of a {spoken} video about the mobile game Arena of Valor (Liên Quân Mobile in Vietnam, RoV in Thailand,
傳說對決 in Taiwan)"""

SENTENCES = """\
You write down {game}, cut into lines for dubbing.

You get what a speech recogniser heard: the words, each with its number, and the pauses between them in seconds.
{heard}

Give the lines in order:
- first and last: the numbers of its first and last word. Every numbered word belongs to exactly one line.
- said: the line as the narrator said it, the way a careful {spoken} editor would put it in subtitles.
- unsure: what a person has to listen to again: a name or a number of `said` you guessed at, or words that make no sense
  as they stand. Not slang, not English words, not plain words you are sure enough of. Most lines have none.

How to write `said`:
{written}

A line is one sentence, or two very short ones that belong together. A long sentence is cut in two where a speaker would
breathe, best at a pause. Aim for {long} a line.

{names}"""

HEARD_VI = """\
It gives no punctuation, and it writes what it does not know the way it sounds in Vietnamese, or as a plain word that is
near. English words, names and letters said one by one come out worst: "đam" is dame (damage), "tanh" is tank, "phích"
is fix, "xe mi" is semi, "gom bô" is combo, "đấu tranh" and "ranh đơn" are đấu rank and rank đơn, "abeta" is out meta,
"q c" is Q&A, "mắt rọt" is Nakroth. "Chiêu" comes out as "chương", "chiều" or "chữ". Read the whole text first: what is
said once clearly tells what the same sounds are elsewhere.

It listened twice. The numbered words come from listening for the names of the game, which finds more names but also
hears some that nobody said. Where the other time, without the names, gave something else, that stands before the words
as (or: ...). Weigh both by what makes sense there: "tại một enzo (or: tại mười bốn hai sáu)" is "tại S4 2026", and "xin
fpt nhé (or: xin phép bác nhé)" is "xin phép bác nhé"."""

WRITTEN_VI = """\
- Punctuation and capitals as in good Vietnamese. Keep every word that was said, slang and filler too; do not polish.
- Names as in the list below, where what was heard sounds like one of them and it makes sense there. The list is there
  to spell by, not to choose from: where plain Vietnamese fits what was heard, it is plain Vietnamese ("mườn mà" is
  "mượt mà", not a name). A name that is not in the list, of a player or a host, is written as it sounds, and the same
  way every time.
- Teams and tournaments the way they were said: "Saigon Phantom" stays that, and letters become the short name, "SGP".
  Letters are often half heard: "em p trên đất thái" is "em FPT trên đất Thái".
- Numbers in digits, the way the game shows them: "Phút 12", "15:30", "130 máu", "4.500 vàng", "1,5 giây", "40%",
  "thắng 3-0", "BO7", "AIC 2026", "chiêu 1", "chiêu 3-2". A season is S1 to S4 and a year, said "ét một hai bảy": write
  "S1 2027". A number that only counts one or two things or belongs to a saying stays a word: "một ván nữa", "hai anh
  em", "năm nay"."""

HEARD_ABROAD = """\
It knows the language well and the game badly: names of heroes, items, teams and players come out as plain words, or as
other names that sound alike. Its punctuation is a guess. Read the whole text first: what is said once clearly tells
what the same sounds are elsewhere, and a hero the lines around are about is likelier than one nobody else mentions.
A mistake keeps the sound: in Chinese the characters are others and are read nearly the same ("互加" is 護甲). Where a
word makes no sense in a video about this game, say it aloud and look for a word or a name of the list that sounds so.
Over laughter, music and shouting it may write a sentence that nobody said, often in another language: all of that line
is unsure."""

HEARD_UNSPACED = """
Words are written without spaces in this language, so a number stands before every few letters, and may stand in the
middle of a word."""

WRITTEN_ABROAD = """\
- In {spoken}, in its own script, with good punctuation. Keep every word that was said, slang and filler too; do not
  polish and do not translate.
- Names as in the list below, where what was heard sounds like one of them and it makes sense there. The list is there
  to spell by, not to choose from: where a plain word fits what was heard, it is the plain word. A name that is not in
  the list, of a player or a host, is written as it sounds, and the same way every time.
- Teams and tournaments the way they were said, in full or as the short name.
- Numbers in digits, the way the game shows them."""

LONG = {"th": "20 to 110 letters", "zh": "8 to 45 characters"}

RULES = """\
You translate {game} so that it can be dubbed.

For every line give:
- said: the line as it was said. It comes from speech recognition: put wrong punctuation, capitals and names right and
  change no other word.
- text: the translation into {language}, as a lively creator of that country would say it out loud. It has to be said in
  the seconds given, so keep it about as long as the original when spoken. {manner}
- short: the same meaning in clearly fewer words, for when text turns out too long. What a number counts stays clear in
  both: losing 70 health is not having 70 left.
- mood: how the line is said, one of {moods}.

`names` has what the game calls the heroes, items and words of these lines in that country. Use them where a line means
them, a nickname included, and call the same thing by the same name in every line. Only names have capitals; plain words
such as damage, items or jungle do not. Names of teams, tournaments and people stay as they are.
`unsure` has words of a line that were guessed at; a person listens to them again later. A name or a number there is
usually right: translate it as it stands. Only where it makes no sense in the line leave it out or keep to what the
words around it say. A line that is laughter or nothing but such words says no more than that: a laugh, or a short
exclamation, never a sentence of your own.
`translated_before` is how the lines just before these were translated: go on in the same voice and with the same names.
A line may be part of a sentence that goes on in the next line: translate it so that the lines still follow each other.
Return every line once, with its id."""

MANNER = "Write numbers the way they are spoken."
MANNER_VI = """\
Speak as Vietnamese players do among themselves: "mình" and "anh em", the English words they use themselves (combat,
  gank, carry, buff, "dame" for damage), and no sentence that sounds translated. Write numbers and short names as in
  subtitles: "40%", "4.500 vàng", "1,5 giây", "thắng 3-0", "chiêu 2", "chiêu cuối", "AIC 2026"."""


class Sentence(BaseModel):
    first: int
    last: int
    said: str
    unsure: list[str]


class Script(BaseModel):
    lines: list[Sentence]


class Line(BaseModel):
    id: str
    said: str
    text: str
    short: str
    mood: str


class Answer(BaseModel):
    lines: list[Line]


Word = tuple[str, float, float]
"""What was said, from when, to when."""
Spent = Callable[[list[dict]], None]
"""Is told what each question to Claude cost."""


def _writing(spoken: str) -> str:
    """How the narration in a language is to be written down."""
    language, home = LANGUAGES[spoken], spoken == "vi"
    return SENTENCES.format(
        game=GAME.format(spoken=language),
        spoken=language,
        heard=HEARD_VI if home else HEARD_ABROAD + (HEARD_UNSPACED if spoken in UNSPACED else ""),
        written=WRITTEN_VI if home else WRITTEN_ABROAD.format(spoken=language),
        long=LONG.get(spoken, "5 to 25 words"),
        names=names.sheet(spoken),
    )


def sentences(
    words: list[Word],
    spoken: str,
    done: Callable[[int, int], None],
    otherwise: list[tuple[float, str]] | None = None,
    spent: Spent | None = None,
) -> list[dict]:
    """Lines that are sentences. Pauses alone cut them wrongly: a lively narrator runs one sentence into the next.
    `otherwise` is what else was heard, by the moment it begins at."""
    rules = _writing(spoken)
    lines: list[dict] = []
    others = list(otherwise or [])
    total = len(words)
    at = 0
    while at < total:
        part = words[at : at + WORDS]
        if at + WORDS < total:
            # Cut at the longest pause of the last quarter, so that no sentence is split between two questions.
            tail = range(WORDS * 3 // 4, len(part))
            part = part[: max(tail, key=lambda i: part[i][1] - part[i - 1][2])]
        asked = []
        for number, (word, start, _) in enumerate(part):
            while others and others[0][0] <= start:
                asked.append(f"\n(or: {others.pop(0)[1]})")
            gap = _gap(part, number)
            asked.append(f"{number}:{word}" + (f" ({gap:.1f}s)" if gap >= 0.2 else ""))
        question = " ".join(asked).strip()
        if lines:
            question = f"Written down so far:\n{' '.join(line['text'] for line in lines)}\n\nGo on with:\n{question}"

        def written(answer: str, before: int = at) -> None:
            reached = re.findall(r'"last":\s*(\d+)\b', answer)
            done(before + (int(reached[-1]) if reached else 0), total)

        next_ = 0
        for line in claude.ask(rules, question, Script, "high", written, spent).lines:
            last = min(max(line.last, next_), len(part) - 1)
            if next_ >= len(part) or not line.said.strip():
                continue
            text = line.said.strip()
            unsure = [guess for guess in line.unsure if guess and guess in text]
            lines.append({"start": part[next_][1], "end": part[last][2], "text": text, "unsure": unsure})
            next_ = last + 1
        if next_ < len(part):  # words left out of the answer are kept as they were heard
            rest = ("" if spoken in UNSPACED else " ").join(word for word, _, _ in part[next_:])
            lines.append({"start": part[next_][1], "end": part[-1][2], "text": rest})
        at += len(part)
        done(at, total)
    return lines


def _gap(words: list[Word], index: int) -> float:
    return words[index + 1][1] - words[index][2] if index + 1 < len(words) else 0


def translate(
    lines: list[dict],
    spoken: str,
    language: str,
    wanted: set[str],
    done: Callable[[list[dict], int, int], None],
    before: dict[str, str] | None = None,
    spent: Spent | None = None,
) -> None:
    """Hands over the translated lines a batch at a time. Lines around the wanted ones go along as context, and so do
    their translations, in `before` by the id of the line, so that a name stays the same from one batch to the next."""
    rules = RULES.format(
        game=GAME.format(spoken=LANGUAGES[spoken]),
        language=LANGUAGES[language],
        manner=MANNER_VI if language == "vi" else MANNER,
        moods=", ".join(MOODS),
    )
    asked = [line for line in lines if line["id"] in wanted]
    translated = dict(before or {})
    for at in range(0, len(asked), BATCH):
        batch = asked[at : at + BATCH]
        first, last = lines.index(batch[0]), lines.index(batch[-1])
        lead = lines[max(0, first - 6) : first]
        question = {
            "names": names.abroad(" ".join(line["text"] for line in [*lead, *batch]), spoken, language),
            "said_before": " ".join(line["text"] for line in lead),
            "translated_before": " ".join(translated[line["id"]] for line in lead if translated.get(line["id"])),
            "said_after": " ".join(line["text"] for line in lines[last + 1 : last + 4]),
            "lines": [
                {"id": line["id"], "seconds": round(line["end"] - line["start"], 1), "said": line["text"]}
                | ({"unsure": line["unsure"]} if line.get("unsure") else {})
                for line in batch
            ],
        }
        answer = claude.ask(rules, json.dumps(question, ensure_ascii=False), Answer, spent=spent)
        known = {line["id"] for line in batch}
        answers = [line.model_dump() for line in answer.lines if line.id in known]
        for line in answers:
            if line["mood"] not in MOODS:
                line["mood"] = "clear"
            translated[line["id"]] = line["text"]
        done(answers, min(at + BATCH, len(asked)), len(asked))
