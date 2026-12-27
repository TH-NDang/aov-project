"""The real worker with the models taken out: made-up lines, translations and tones instead of a voice."""

import os
import shutil
import time

import numpy as np

from dub import claude, listen, models, split, tongue, translate, voice, worker


def separate(sound, voice_file, bed, progress):
    shutil.copyfile(sound, voice_file)
    shutil.copyfile(sound, bed)
    with voice_file.with_name("splits").open("a") as splits:
        splits.write("x")
    progress(1, 1)


def words(_voice, spoken, progress):
    if "FAKE_DEAF" in os.environ:
        raise RuntimeError("cannot hear")
    if "FAKE_BLOCKED" in os.environ:
        error = OSError("An Application Control policy has blocked this file")
        error.winerror = 4551
        raise error
    progress(1, 1)
    texts = ["câu thứ nhất", "câu thứ hai", "câu thứ ba"] if spoken == "vi" else [f"{spoken} {n}" for n in range(3)]
    times = [(0.5, 2.0), (2.5, 4.0), (4.5, 5.5)]
    return {"lines": [[(text, *time)] for text, time in zip(texts, times, strict=True)], "otherwise": []}


def translated(asked, _spoken, language, wanted, done, before, spent):
    answers = [
        {
            "id": line["id"],
            "said": line["text"] + ".",
            "text": f"{language} {line['text']} a long one",
            "short": f"{language} short",
            "mood": "excited",
        }
        for line in asked
        if line["id"] in wanted
    ]
    spent([{"model": "claude-opus-5-6", "asked": 900, "answered": 100, "usd": 0.0056}])
    done(answers, len(answers), len(answers))


def recognise(video, progress):
    assert video.exists()
    time.sleep(float(os.environ.get("FAKE_SLOW", "0")))
    progress(1, 1)
    return {"spoken": "th", "sure": True}


class Voices:
    def say(self, _engine, ask):
        time.sleep(float(os.environ.get("FAKE_SLOW", "0")))
        seconds = 1.0 if "short" in ask.text else float(os.environ.get("FAKE_SECONDS", "3"))
        at = np.arange(int(24_000 * seconds)) / 24_000
        return (0.3 * np.sin(2 * np.pi * 220 * at)).astype(np.float32), 24_000


split.separate = separate
listen.words = words
tongue.recognise = recognise
claude.ready = lambda: False
translate.translate = translated
voice.Voices = Voices
models.missing = lambda names: []

if __name__ == "__main__":
    worker.main()
