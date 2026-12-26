import { call, send } from "@/lib/api"
import type { Edit } from "@/model/edits"
import type { EngineId, Job, Lang, ProgramState, Project, ProjectSummary, SpeakerId, VoiceId } from "@/model/project"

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
  file: File
  spoken: Lang
  targets: Lang[]
  engine: EngineId
  speaker: SpeakerId
  consent: boolean
}

export type JobAsk =
  | { kind: "prepare"; again?: boolean }
  | { kind: "translate"; lang: Lang; lines: string[] }
  | { kind: "speak"; lang: Lang; lines: string[]; again?: boolean }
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
  addVideo(video: NewVideo, progress: (share: number) => void, signal: AbortSignal) {
    const { file, spoken, targets, engine, speaker, consent } = video
    const asked = new URLSearchParams({ name: file.name, spoken, engine, speaker, consent: String(consent) })
    targets.forEach((lang) => asked.append("targets", lang))
    return send<Project>(`/api/projects?${asked}`, file, progress, signal)
  },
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
