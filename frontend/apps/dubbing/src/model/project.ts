// What the program in dubbing/ knows about a video, as its API sends it.

export type Lang = "en" | "th" | "id" | "zh"
export type EngineId = "clone" | "near" | "light"
export type Mood = "clear" | "excited" | "surprised" | "playful" | "calm" | "warm"

/** One line of the narrator. `heard` marks words nobody has looked at yet, `unsure` the ones that were guessed at. */
export type Line = { id: string; start: number; end: number; text: string; heard: boolean; unsure?: string[] }

export type Take = { id: string; text: string; engine: EngineId; mood: Mood; duration: number; peaks: string }

/** A line in one language. `other` is its shorter or longer wording, `of` the Vietnamese it was translated from. */
export type Dub = { text?: string; other?: string; mood?: Mood; of?: string; take?: string; takes?: Take[] }

export type ExportFile = { name: string; size: number }

export type Project = {
  id: string
  rev: number
  name: string
  updated: number
  duration: number
  width: number
  height: number
  play: string
  peaks: string
  bed: number
  engine: EngineId
  /** When the person who speaks agreed to a voice that follows theirs. */
  consent: number | true | null
  targets: Lang[]
  lines: Line[]
  dubs: Partial<Record<Lang, Record<string, Dub>>>
  exports: Partial<Record<Lang, { at: number; old: boolean; files: ExportFile[] }>>
}

export type JobKind = "prepare" | "translate" | "speak" | "export" | "setup"

export type Job = {
  id: string
  kind: JobKind
  project: string
  lang: Lang | ""
  lines: string[]
  engine: EngineId | ""
  state: "waiting" | "running" | "failed"
  stage: string
  done: number
  total: number
  line: string
  /** Seconds left of this step, once they can be told. */
  left: number | null
  code: string
  detail: string
}

export type ProjectSummary = {
  id: string
  name: string
  updated: number
  duration: number
  targets: Lang[]
  lines: number
  said: Partial<Record<Lang, number>>
  poster: boolean
  jobs: Job[]
}

export type Engine = {
  id: EngineId
  languages: Lang[]
  ready: boolean
  download: number
  elsewhere: boolean
  /** Windows keeps its library from running on this machine. */
  blocked: boolean
}

export type ProgramState = {
  engines: Engine[]
  /** `here`: this machine is where the program runs, so its key can be written down from the screen. */
  translate: { ready: boolean; model: string; here: boolean }
  sample: boolean
  jobs: Job[]
}

/** Whether a voice speaks a language; it is taken to until the program has answered. */
export const speaks = (program: ProgramState | undefined, engine: EngineId, lang: Lang) =>
  program?.engines.find(({ id }) => id === engine)?.languages.includes(lang) ?? true

export const isBlocked = (program: ProgramState | undefined, engine: EngineId) =>
  program?.engines.find(({ id }) => id === engine)?.blocked ?? false

/** Whether a voice takes after the person who speaks, who has to agree to that. */
export const follows = (engine: EngineId) => engine !== "light"

export const LANGS: Lang[] = ["en", "th", "id", "zh"]

export const LANG_NAMES: Record<Lang, string> = {
  en: "Tiếng Anh",
  th: "Tiếng Thái",
  id: "Tiếng Indonesia",
  zh: "Tiếng Trung",
}

/** Where the word "language" is already near by. */
export const shortName = (lang: Lang) => LANG_NAMES[lang].replace("Tiếng ", "")

export const LANG_TAGS: Record<Lang, string> = { en: "en", th: "th", id: "id", zh: "zh-Hant" }

export const MOODS: [Mood, string][] = [
  ["clear", "Rõ ràng"],
  ["excited", "Hào hứng"],
  ["surprised", "Bất ngờ"],
  ["playful", "Đùa vui"],
  ["calm", "Nhẹ nhàng"],
  ["warm", "Thân mật"],
]

export const dubOf = (project: Project, lang: Lang, line: string): Dub => project.dubs[lang]?.[line] ?? {}

export const takeOf = (dub: Dub): Take | undefined => dub.takes?.find((take) => take.id === dub.take)
