"""The real worker with the models taken out: made-up lines, translations and tones instead of a voice."""

import os
import shutil
import time

import numpy as np

from dub import claude, listen, models, split, translate, voice, worker


def separate(sound, voice_file, bed, progress):
    shutil.copyfile(sound, voice_file)
    shutil.copyfile(sound, bed)
    with voice_file.with_name("splits").open("a") as splits:
        splits.write("x")
    progress(1, 1)


def words(_voice, progress):
    if "FAKE_DEAF" in os.environ:
        raise RuntimeError("cannot hear")
    if "FAKE_BLOCKED" in os.environ:
        error = OSError("An Application Control policy has blocked this file")
        error.winerror = 4551
        raise error
    progress(1, 1)
    said = [(0.5, 2.0, "câu thứ nhất"), (2.5, 4.0, "câu thứ hai"), (4.5, 5.5, "câu thứ ba")]
    return {"lines": [[(text, start, end)] for start, end, text in said], "otherwise": []}


def translated(asked, language, wanted, done, before):
    answers = [
        {
            "id": line["id"],
            "vietnamese": line["text"] + ".",
            "text": f"{language} {line['text']} a long one",
            "short": f"{language} short",
            "mood": "excited",
        }
        for line in asked
        if line["id"] in wanted
    ]
    done(answers, len(answers), len(answers))


class Voices:
    def say(self, engine, text, language, mood, reference, seed):
        time.sleep(float(os.environ.get("FAKE_SLOW", "0")))
        seconds = 1.0 if "short" in text else float(os.environ.get("FAKE_SECONDS", "3"))
        at = np.arange(int(24_000 * seconds)) / 24_000
        return (0.3 * np.sin(2 * np.pi * 220 * at)).astype(np.float32), 24_000


split.separate = separate
listen.words = words
claude.ready = lambda: False
translate.translate = translated
voice.Voices = Voices
models.missing = lambda names: []

if __name__ == "__main__":
    worker.main()
