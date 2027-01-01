// The voices one language of a video was said in, side by side. dubbing/dub/store.py picks takes the same way.
import { dubOf, ENGINES, hasSpeakers, SPEAKERS, speaks, takeOf } from "./project"
import type { Dub, EngineId, Job, Lang, ProgramState, Project, SpeakerId, Take, VoiceChoice } from "./project"

export const voiceOf = (project: Project, lang: Lang): VoiceChoice =>
  project.voices[lang] ?? { engine: project.engine, speaker: project.speaker }

/** What tells one voice from another. Only Vietnamese has several ready ones. */
export const voiceKey = ({ engine, speaker = "" }: { engine: string; speaker?: string }, lang: Lang | "") =>
  hasSpeakers(engine as EngineId, lang ? [lang] : []) ? `${engine}:${speaker}` : engine

/** The take of a line in one voice: the one that was picked there, or the one that fits best. */
export function takeIn(dub: Dub, key: string, lang: Lang): Take | undefined {
  const takes = dub.takes ?? []
  const picked = takes.find((take) => take.id === dub.picks?.[key])
  if (picked) return picked
  const own = takes.filter((take) => voiceKey(take, lang) === key)
  const current = own.filter((take) => take.text === dub.text || take.text === dub.other)
  return (current.length > 0 ? current : own).reduce<Take | undefined>(
    (best, take) => (best && best.duration <= take.duration ? best : take),
    undefined,
  )
}

/** Whether a take says the line as it is written now, in that voice or by the choice of a person. */
export const isFresh = (dub: Dub, take: Take, key: string, lang: Lang) =>
  (take.text === dub.text || take.text === dub.other) &&
  take.mood === dub.mood &&
  (voiceKey(take, lang) === key || dub.picks?.[key] === take.id)

/** The lines still to be said in a voice, out of those that are translated. */
export function leftToSay(project: Project, lang: Lang, voice: VoiceChoice) {
  const key = voiceKey(voice, lang)
  return project.lines
    .filter(({ id }) => {
      const dub = dubOf(project, lang, id)
      const take = takeIn(dub, key, lang)
      return dub.text?.trim() && !(take && isFresh(dub, take, key, lang))
    })
    .map(({ id }) => id)
}

/**
 * The voices that could still say something of a language: not made yet, or not to the end. The likeliest stands first:
 * another than the one in use, or that one as long as nothing was said.
 */
export function voicesToMake(program: ProgramState | undefined, project: Project, lang: Lang, versions: Version[]) {
  const current = voiceKey(voiceOf(project, lang), lang)
  const silent = !versions.some(({ takes }) => takes.some(Boolean))
  const later = (voice: VoiceChoice) => Number((voiceKey(voice, lang) === current) !== silent)
  return ENGINES.filter((engine) => speaks(program, engine, lang))
    .flatMap((engine) => {
      const speakers = hasSpeakers(engine, [lang]) ? SPEAKERS.map(([id]) => id) : [project.speaker]
      return speakers.map((speaker): VoiceChoice => ({ engine, speaker }))
    })
    .filter((voice) => {
      const underWay = versions.some(({ key, job }) => job && key === voiceKey(voice, lang))
      return !underWay && (silent || leftToSay(project, lang, voice).length > 0)
    })
    .sort((one, other) => later(one) - later(other))
}

export type Version = {
  key: string
  voice: VoiceChoice
  inUse: boolean
  /** What is heard of each line, in the order of the lines. */
  takes: (Take | undefined)[]
  /** How many lines it says as they are written now. */
  said: number
  /** The work that is making it. */
  job?: Job
}

/** Every voice a language was said in or is being said in, the one in use among them. The order never changes. */
export function versionsOf(project: Project, lang: Lang, jobs: Job[]): Version[] {
  const inUse = voiceKey(voiceOf(project, lang), lang)
  const making = jobs.filter((job) => job.kind === "speak" && job.lang === lang && job.state !== "failed")
  const found = new Map<string, VoiceChoice>()
  const add = (engine: EngineId, speaker: SpeakerId = project.speaker) => {
    const key = voiceKey({ engine, speaker }, lang)
    if (!found.has(key)) found.set(key, { engine, speaker })
  }
  add(...voiceParts(voiceOf(project, lang)))
  for (const { id } of project.lines) for (const take of dubOf(project, lang, id).takes ?? []) add(...voiceParts(take))
  for (const job of making) add(job.engine as EngineId, job.speaker || undefined)
  return [...found]
    .sort(([one], [other]) => (one < other ? -1 : 1))
    .map(([key, voice]) => {
      const dubs = project.lines.map(({ id }) => dubOf(project, lang, id))
      const takes = dubs.map((dub) => (key === inUse ? takeOf(dub) : takeIn(dub, key, lang)))
      return {
        key,
        voice,
        inUse: key === inUse,
        takes,
        said: takes.filter((take, index) => take && isFresh(dubs[index]!, take, key, lang)).length,
        job: making.find((job) => voiceKey({ engine: job.engine, speaker: job.speaker }, lang) === key),
      }
    })
}

const voiceParts = ({ engine, speaker }: { engine: EngineId; speaker?: SpeakerId }) => [engine, speaker] as const
