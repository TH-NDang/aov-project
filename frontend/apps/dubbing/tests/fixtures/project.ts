import type { Job, Line, Project, Take } from "../../src/model/project.ts"

const line = (id: string, start: number, end: number, text: string): Line => ({ id, start, end, text, heard: false })

export const take = (id: string, text: string, duration = 1.5): Take => ({
  id,
  text,
  engine: "clone",
  mood: "clear",
  duration,
  peaks: "",
})

/** Three lines with English said for the first two, in a video of ten seconds. */
export const project = (change: Partial<Project> = {}): Project => ({
  id: "0123456789ab",
  rev: 1,
  name: "Video",
  updated: 0,
  duration: 10,
  width: 1920,
  height: 1080,
  play: "source.mp4",
  peaks: "",
  bed: 1,
  spoken: "vi",
  engine: "clone",
  speaker: "hai-dang",
  voices: {},
  consent: 1,
  targets: ["en"],
  lines: [line("a", 0, 2, "một hai ba bốn"), line("b", 3, 5, "năm sáu"), line("c", 6, 8, "bảy")],
  dubs: {
    en: {
      a: {
        text: "one two",
        other: "one",
        mood: "clear",
        of: "một hai ba bốn",
        take: "t1",
        takes: [take("t1", "one two")],
      },
      b: { text: "five", mood: "clear", of: "năm sáu", take: "t2", takes: [take("t2", "five")] },
    },
  },
  exports: {},
  spent: [],
  unrecorded: false,
  ...change,
})

export const job = (change: Partial<Job>): Job => ({
  id: "j",
  kind: "speak",
  project: "0123456789ab",
  lang: "en",
  lines: [],
  engine: "clone",
  speaker: "",
  state: "running",
  stage: "speak",
  done: 0,
  total: 0,
  line: "",
  left: null,
  code: "",
  detail: "",
  ...change,
})
