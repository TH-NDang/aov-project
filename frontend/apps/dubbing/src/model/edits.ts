// Every change a person makes, as the API takes it, with the change that takes it back.
import {
  dubOf,
  LANGS,
  takeOf,
  type Dub,
  type Lang,
  type Line,
  type Mood,
  type Project,
  type VoiceChoice,
} from "./project"
import { takeIn, voiceKey, voiceOf } from "./voices"

export type Edit =
  | { kind: "lines"; lines: Line[] }
  | {
      kind: "dub"
      lang: Lang
      line: string
      text?: string
      other?: string
      mood?: Mood
      take?: string
      picked?: string
    }
  | ({ kind: "voice"; lang: Lang } & VoiceChoice)
  | {
      kind: "project"
      name?: string
      bed?: number
      spoken?: Lang
      targets?: Lang[]
      consent?: true
    }

/** `key` joins a run of small changes of one thing, such as dragging a slider, into one step back. */
export type Step = { forth: Edit[]; back: Edit[]; key?: string }

/** The project as it will be, shown at once while the program writes it down. */
export function applyEdit(project: Project, edit: Edit): Project {
  if (edit.kind === "lines") return { ...project, lines: edit.lines }
  if (edit.kind === "voice") return inVoice(project, edit.lang, { engine: edit.engine, speaker: edit.speaker })
  const { kind, ...change } = edit
  if (kind === "project") return { ...project, ...(change as Partial<Project>) }
  const { lang, line, picked, ...words } = change as Omit<Extract<Edit, { kind: "dub" }>, "kind">
  const dub: Dub = { ...dubOf(project, lang, line), ...words }
  if (words.take !== undefined) {
    dub.picks = { ...dub.picks, [voiceKey(voiceOf(project, lang), lang)]: picked ?? words.take }
  }
  if (words.text !== undefined) dub.of = project.lines.find((one) => one.id === line)?.text ?? ""
  return { ...project, dubs: { ...project.dubs, [lang]: { ...project.dubs[lang], [line]: dub } } }
}

/** Every line of a language in another voice, as far as it was said in that. */
function inVoice(project: Project, lang: Lang, voice: VoiceChoice): Project {
  const [before, after] = [voiceKey(voiceOf(project, lang), lang), voiceKey(voice, lang)]
  const dubs = Object.entries(project.dubs[lang] ?? {}).map(([line, dub]): [string, Dub] => {
    const now = takeOf(dub)
    const picks = now && voiceKey(now, lang) === before ? { [before]: now.id, ...dub.picks } : dub.picks
    const take = takeIn(dub, after, lang)
    if (!take) return [line, { ...dub, picks }]
    const [text, other] = take.text === dub.other ? [dub.other, dub.text] : [dub.text, dub.other]
    return [line, { ...dub, picks, take: take.id, text, other }]
  })
  const made = project.exports[lang]
  return {
    ...project,
    voices: { ...project.voices, [lang]: voice },
    dubs: { ...project.dubs, [lang]: Object.fromEntries(dubs) },
    exports: made ? { ...project.exports, [lang]: { voice: before, ...made } } : project.exports,
  }
}

export const applyEdits = (project: Project, edits: Edit[]) => edits.reduce(applyEdit, project)

const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => n.toString(16).padStart(2, "0")).join("")

const round = (seconds: number) => Math.round(seconds * 100) / 100

function linesStep(project: Project, lines: Line[], key?: string): Step {
  return { forth: [{ kind: "lines", lines }], back: [{ kind: "lines", lines: project.lines }], key }
}

export function writeLine(project: Project, id: string, text: string): Step {
  return linesStep(
    project,
    project.lines.map((line) => (line.id === id ? { ...line, text, heard: false, unsure: [] } : line)),
  )
}

/** The words that were guessed at are right as they stand. */
export function confirmLine(project: Project, id: string): Step {
  return linesStep(
    project,
    project.lines.map((line) => (line.id === id ? { ...line, unsure: [] } : line)),
  )
}

/** A change of a line in one language. What it had before comes back as an empty value when it had none. */
export function changeDub(project: Project, lang: Lang, line: string, change: Partial<Dub>): Step {
  const { text, other, mood, take } = change
  const before = dubOf(project, lang, line)
  const forth: Edit = { kind: "dub", lang, line }
  const back: Edit = { kind: "dub", lang, line }
  if (text !== undefined) [forth.text, back.text] = [text, before.text ?? ""]
  if (other !== undefined) [forth.other, back.other] = [other, before.other ?? ""]
  if (mood !== undefined) [forth.mood, back.mood] = [mood, before.mood ?? "clear"]
  if (take !== undefined) {
    const picked = before.picks?.[voiceKey(voiceOf(project, lang), lang)]
    Object.assign(forth, { take })
    Object.assign(back, { take: before.take ?? "", picked: picked ?? "" })
  }
  return { forth: [forth], back: [back] }
}

export function changeProject(
  project: Project,
  change: Omit<Extract<Edit, { kind: "project" }>, "kind">,
  key?: string,
) {
  const before = Object.fromEntries(Object.keys(change).map((name) => [name, project[name as keyof typeof change]]))
  return { forth: [{ kind: "project", ...change }], back: [{ kind: "project", ...before }], key } as Step
}

export function changeVoice(project: Project, lang: Lang, voice: VoiceChoice): Step {
  return {
    forth: [{ kind: "voice", lang, ...voice }],
    back: [{ kind: "voice", lang, ...voiceOf(project, lang) }],
  }
}

const SHORTEST = 0.3

/** A line put at another time, kept between its neighbours. */
export function retime(project: Project, id: string, start: number, end: number): Step {
  const index = project.lines.findIndex((line) => line.id === id)
  const line = project.lines[index]!
  const from = project.lines[index - 1]?.end ?? 0
  const to = project.lines[index + 1]?.start ?? project.duration
  const moved = Math.abs(end - start - (line.end - line.start)) < 0.005
  if (moved) {
    const length = line.end - line.start
    start = Math.min(Math.max(start, from), to - length)
    end = start + length
  } else {
    start = Math.min(Math.max(start, from), line.end - SHORTEST)
    end = Math.max(Math.min(end, to), start + SHORTEST)
  }
  return linesStep(
    project,
    project.lines.map((one) => (one.id === id ? { ...one, start: round(start), end: round(end) } : one)),
  )
}

/** One line made two at a moment, its words shared out in the same proportion. */
export function splitLine(project: Project, id: string, at: number): (Step & { added: string }) | null {
  const line = project.lines.find((one) => one.id === id)
  if (!line || at < line.start + SHORTEST || at > line.end - SHORTEST) return null
  const words = line.text.split(/\s+/).filter(Boolean)
  const share = Math.round((words.length * (at - line.start)) / (line.end - line.start))
  const cut = Math.min(Math.max(share, words.length > 1 ? 1 : 0), Math.max(words.length - 1, 0))
  const added = newId()
  const part = (text: string, change: Partial<Line>): Line => ({
    ...line,
    ...change,
    text,
    unsure: line.unsure?.filter((guess) => text.includes(guess)),
  })
  const step = linesStep(
    project,
    project.lines.flatMap((one) =>
      one === line
        ? [
            part(words.slice(0, cut).join(" "), { end: round(at) }),
            part(words.slice(cut).join(" "), { id: added, start: round(at) }),
          ]
        : [one],
    ),
  )
  return { ...step, added }
}

/** A line joined with the one after it, in every language. */
export function mergeWithNext(project: Project, id: string): Step | null {
  const index = project.lines.findIndex((line) => line.id === id)
  const [line, next] = [project.lines[index], project.lines[index + 1]]
  if (!line || !next) return null
  const join = (...parts: (string | undefined)[]) => parts.filter((part) => part?.trim()).join(" ")
  const merged: Line = {
    ...line,
    end: next.end,
    text: join(line.text, next.text),
    unsure: [...(line.unsure ?? []), ...(next.unsure ?? [])],
  }
  const step = linesStep(
    project,
    project.lines.flatMap((one) => (one === next ? [] : one === line ? [merged] : [one])),
  )
  for (const lang of LANGS) {
    const [first, second] = [dubOf(project, lang, line.id), dubOf(project, lang, next.id)]
    if (!first.text && !second.text) continue
    const words = changeDub(project, lang, line.id, { text: join(first.text, second.text), other: "", take: "" })
    step.forth.push(...words.forth)
    step.back.push(...words.back)
  }
  return step
}

export function removeLine(project: Project, id: string): Step {
  return linesStep(
    project,
    project.lines.filter((line) => line.id !== id),
  )
}

/** An empty line at a moment nobody speaks at. */
export function addLine(project: Project, at: number): (Step & { added: string }) | null {
  const before = project.lines.findLast((line) => line.start <= at)
  const next = project.lines.find((line) => line.start > at)
  const start = Math.max(at, before?.end ?? 0)
  const end = Math.min(start + 2, next?.start ?? project.duration)
  if (end - start < SHORTEST) return null
  const added = newId()
  const line = { id: added, start: round(start), end: round(end), text: "", heard: false }
  const lines = [...project.lines, line].sort((a, b) => a.start - b.start)
  return { ...linesStep(project, lines), added }
}
