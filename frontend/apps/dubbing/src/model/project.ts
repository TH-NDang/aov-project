// What the program in dubbing/ knows about a video, as its API sends it.

export type Lang = "vi" | "en" | "th" | "id" | "zh"
export type EngineId = "clone" | "near" | "light"
/** The ready voices of Vietnamese. */
export type SpeakerId = "hai-dang" | "truc-ly" | "quang-son" | "ngoc-tran" | "minh-triet" | "thuy-dung"
export type Mood = "clear" | "excited" | "surprised" | "playful" | "calm" | "warm"

/** One line of the narrator. `heard` marks words nobody has looked at yet, `unsure` the ones that were guessed at. */
export type Line = { id: string; start: number; end: number; text: string; heard: boolean; unsure?: string[] }

export type Take = {
  id: string
  text: string
  engine: EngineId
  /** Not there in takes from before Vietnamese could be said. */
  speaker?: SpeakerId
  mood: Mood
  duration: number
  peaks: string
}

/** A line in one language. `other` is its shorter or longer wording, `of` the words it was translated from. */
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
  /** What is spoken in the video. */
  spoken: Lang
  engine: EngineId
  speaker: SpeakerId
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
  /** The kind of voice; of a setup, the model that is fetched. */
  engine: EngineId | VoiceId | ""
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

export type VoiceId = "voxcpm" | "pocket" | "supertonic" | "vieneu"

/** A model that speaks: which kinds of voice it gives, and in which languages. */
export type Voice = {
  id: VoiceId
  engines: EngineId[]
  languages: Lang[]
  ready: boolean
  download: number
  elsewhere: boolean
  /** Windows keeps its library from running on this machine. */
  blocked: boolean
}

export type ProgramState = {
  voices: Voice[]
  /** `here`: this machine is where the program runs, so its key can be written down from the screen. */
  translate: { ready: boolean; model: string; here: boolean }
  sample: boolean
  jobs: Job[]
}

export const voiceFor = (program: ProgramState | undefined, engine: EngineId, lang: Lang) =>
  program?.voices.find((voice) => voice.engines.includes(engine) && voice.languages.includes(lang))

/** Whether a language can be said here in a kind of voice; it is taken to be until the program has answered. */
export function speaks(program: ProgramState | undefined, engine: EngineId, lang: Lang) {
  const voice = voiceFor(program, engine, lang)
  return program ? voice !== undefined && !voice.blocked : true
}

/** Whether a voice takes after the person who speaks, who has to agree to that. */
export const follows = (engine: EngineId) => engine !== "light"

/** Whether there are several ready voices to choose from. */
export const hasSpeakers = (engine: EngineId, langs: Lang[]) => engine === "light" && langs.includes("vi")

export const LANGS: Lang[] = ["vi", "en", "th", "id", "zh"]

export const LANG_NAMES: Record<Lang, string> = {
  vi: "Tiếng Việt",
  en: "Tiếng Anh",
  th: "Tiếng Thái",
  id: "Tiếng Indonesia",
  zh: "Tiếng Trung",
}

/** Where the word "language" is already near by. */
export const shortName = (lang: Lang) => LANG_NAMES[lang].replace("Tiếng ", "")

export const LANG_TAGS: Record<Lang, string> = { vi: "vi", en: "en", th: "th", id: "id", zh: "zh-Hant" }

/** What a video is dubbed into when nothing else was chosen. */
export const usualTarget = (spoken: Lang): Lang => (spoken === "vi" ? "en" : "vi")

export const SPEAKERS: [SpeakerId, name: string, who: string][] = [
  ["hai-dang", "Hải Đăng", "Nam miền Bắc"],
  ["quang-son", "Quang Sơn", "Nam miền Trung"],
  ["minh-triet", "Minh Triết", "Nam miền Nam"],
  ["truc-ly", "Trúc Ly", "Nữ miền Bắc"],
  ["ngoc-tran", "Ngọc Trân", "Nữ miền Trung"],
  ["thuy-dung", "Thùy Dung", "Nữ miền Nam"],
]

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
