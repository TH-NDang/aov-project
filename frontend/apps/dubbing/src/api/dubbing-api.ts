import { call, send } from "@/lib/api"
import type { Edit } from "@/model/edits"
import type {
  EngineId,
  Job,
  Lang,
  ProgramState,
  Project,
  ProjectSummary,
  SpeakerId,
  VoiceChoice,
  VoiceId,
} from "@/model/project"

export const dubKeys = {
  state: ["state"] as const,
  names: ["names"] as const,
  projects: ["projects"] as const,
  project: (id: string) => ["project", id] as const,
  pulse: (id: string) => ["pulse", id] as const,
  /** Changes of one project, written one after another. */
  edits: (id: string) => ["edits", id] as const,
}

export type NewVideo = {
  /** One that was sent before. */
  video: string
  name: string
  spoken: Lang
  targets: Lang[]
  engine: EngineId
  speaker: SpeakerId
  consent: boolean
}

/** What is spoken in a video: nothing when nobody speaks, or in a language that is not one of ours. */
export type Guess = { spoken: Lang | null; sure: boolean }

export type JobAsk =
  | { kind: "prepare"; again?: boolean }
  | { kind: "translate"; lang: Lang; lines: string[] }
  /** `voice`: said in another one than the voice in use, and kept beside it. */
  | { kind: "speak"; lang: Lang; lines: string[]; again?: boolean; voice?: VoiceChoice }
  | { kind: "export"; lang: Lang; files: ("video" | "sound" | "subtitles")[] }

export const dubApi = {
  signIn: (password: string) => call("POST", "/api/sign-in", { password }),
  state: () => call<ProgramState>("GET", "/api/state"),
  putKey: (key: string) => call("PUT", "/api/key", { key }),
  /** The names a person added, one a line, for every video. */
  names: () => call<{ text: string }>("GET", "/api/names"),
  putNames: (text: string) => call<{ text: string }>("PUT", "/api/names", { text }),
  setup: (voice: VoiceId) => call<Job>("POST", "/api/setup", { voice }),
  projects: () => call<ProjectSummary[]>("GET", "/api/projects"),
  addSample: () => call<Project>("POST", "/api/sample"),
  /** Sends a video as soon as it is chosen; it becomes a project once the person has said what to do with it. */
  sendVideo: (file: File, progress: (share: number) => void, signal: AbortSignal) =>
    send<{ id: string }>(`/api/videos?${new URLSearchParams({ name: file.name })}`, file, progress, signal),
  recognise: (video: string) => call<Guess>("POST", `/api/videos/${video}/spoken`),
  dropVideo: (video: string) => call("DELETE", `/api/videos/${video}`),
  addVideo: (video: NewVideo) => call<Project>("POST", "/api/projects", video),
  project: (id: string) => call<Project>("GET", `/api/projects/${id}`),
  pulse: (id: string) => call<{ rev: number; jobs: Job[] }>("GET", `/api/projects/${id}/pulse`),
  edit: (id: string, edits: Edit[]) => call<Project>("PATCH", `/api/projects/${id}`, { edits }),
  remove: (id: string) => call("DELETE", `/api/projects/${id}`),
  restore: (id: string) => call("POST", `/api/projects/${id}/restore`),
  addJob: (id: string, job: JobAsk) => call<Job>("POST", `/api/projects/${id}/jobs`, job),
  stopJob: (job: string) => call("DELETE", `/api/jobs/${job}`),
}

export const mediaUrl = (id: string, what: "play" | "bed" | "poster") => `/api/projects/${id}/media/${what}`
export const takeUrl = (id: string, take: string, pace: number) => `/api/projects/${id}/takes/${take}?pace=${pace}`
/** A ready voice saying hello. */
export const speakerUrl = (speaker: SpeakerId) => `/voices/${speaker}.mp3`
export const exportUrl = (id: string, name: string, at: number) => `/api/projects/${id}/exports/${name}?at=${at}`
