import { EASY, LIMIT, slot } from "./fit"
import { dubOf, takeOf, type Job, type Lang, type Project } from "./project"
import { isFresh, voiceKey, voiceOf } from "./voices"

export type LineState =
  | { kind: "making" }
  | { kind: "waiting" }
  /** No translation yet, or one of words that have changed since. */
  | { kind: "untranslated" }
  | { kind: "outdated" }
  /** No voice yet, or one that says something else or is not the voice of this video any more. */
  | { kind: "silent" }
  | { kind: "changed" }
  | { kind: "over"; seconds: number }
  | { kind: "fast"; percent: number }
  | { kind: "ready" }

const isAt = (job: Job, lang: Lang, line: string) =>
  job.lang === lang && job.state !== "failed" && job.lines.includes(line)

export function lineState(project: Project, lang: Lang, index: number, jobs: Job[]): LineState {
  const line = project.lines[index]!
  const dub = dubOf(project, lang, line.id)
  const voice = voiceKey(voiceOf(project, lang), lang)
  // Another voice that is being made beside this one changes nothing about the line.
  const speaking = jobs.find((job) => job.kind === "speak" && isAt(job, lang, line.id) && voiceKey(job, lang) === voice)
  if (speaking?.line === line.id) return { kind: "making" }
  // Lines already said by the job under way are done; the ones after the line being made still wait.
  if (speaking) {
    const at = project.lines.findIndex((other) => other.id === speaking.line)
    if (speaking.state === "waiting" || index > at) return { kind: "waiting" }
  }
  if (jobs.some((job) => job.kind === "translate" && isAt(job, lang, line.id))) return { kind: "waiting" }
  if (!dub.text?.trim()) return { kind: "untranslated" }
  if (dub.of !== line.text) return { kind: "outdated" }
  const take = takeOf(dub)
  if (!take) return { kind: "silent" }
  if (take.text !== dub.text || !isFresh(dub, take, voice, lang)) return { kind: "changed" }
  const room = slot(project.lines, index, project.duration)
  const ratio = take.duration / room
  if (ratio > LIMIT) return { kind: "over", seconds: Math.round((take.duration / LIMIT - room) * 10) / 10 }
  if (ratio > EASY) return { kind: "fast", percent: Math.round((ratio - 1) * 100) }
  return { kind: "ready" }
}

/** What is still to do in a language: the lines to translate, and all the lines to give a voice. */
export function leftToDo(project: Project, lang: Lang, jobs: Job[]) {
  const translate: string[] = []
  const speak: string[] = []
  project.lines.forEach((line, index) => {
    if (!line.text.trim()) return
    const { kind } = lineState(project, lang, index, jobs)
    if (kind === "untranslated" || kind === "outdated") translate.push(line.id)
    if (kind === "untranslated" || kind === "outdated" || kind === "silent" || kind === "changed") speak.push(line.id)
  })
  return { translate, speak }
}

/** Lines cut at the pauses, without Claude, that nobody has worked on: with Claude there they are better cut anew. */
export const isRough = (project: Project) =>
  project.lines.length > 0 && project.lines.every((line) => line.heard) && Object.keys(project.dubs).length === 0

export function voicedCount(project: Project, lang: Lang) {
  return project.lines.filter((line) => takeOf(dubOf(project, lang, line.id))).length
}
