import { pickTranslation } from "@aov/ui/lib/translation-fallback"
import type { SkillDemo, SkillDemoText } from "../../../lib/skill-demos-api"

export interface DemoMoment {
  at: number
  until: number
  text: string
  point: { x: number; y: number } | null
}

export interface DemoCase {
  name: string
  at: number
  until: number
  moments: DemoMoment[]
  slow: { from: number; until: number }[]
}

/** One clip as a stretch of the whole demonstration: the clips play one after another as a single film. */
export interface DemoChapter {
  key: string
  skillKey: string | null
  /** Where the clip starts in the whole film, in seconds. */
  start: number
  length: number
  video: string
  still: string
  cases: DemoCase[]
}

const wording = (texts: SkillDemoText[], locale: string) => pickTranslation(texts, locale)?.text ?? ""

/**
 * The clips that can be played, in order, with their words in the reader's language. A clip of an ability the kit does
 * not have, such as one a rework took away, is left out.
 */
export function readChapters(
  demos: readonly SkillDemo[] | undefined,
  skillKeys: readonly string[],
  locale: string,
): DemoChapter[] {
  let start = 0
  return (demos ?? []).flatMap((demo) => {
    const video = demo.video.currentVersion?.url
    const still = demo.still.currentVersion?.url
    if (!video || !still || !demo.cases.length || !(demo.durationSeconds > 0)) return []
    if (demo.skillKey !== null && !skillKeys.includes(demo.skillKey)) return []
    const chapter: DemoChapter = {
      key: demo.key,
      skillKey: demo.skillKey,
      start,
      length: demo.durationSeconds,
      video,
      still,
      cases: demo.cases.map((shown, at) => ({
        name: wording(shown.names, locale),
        at: shown.at,
        until: demo.cases[at + 1]?.at ?? demo.durationSeconds,
        slow: shown.slow,
        moments: shown.moments.map((moment) => ({
          at: moment.at,
          until: moment.until,
          text: wording(moment.texts, locale),
          point: moment.x == null || moment.y == null ? null : { x: moment.x, y: moment.y },
        })),
      })),
    }
    start += demo.durationSeconds
    return [chapter]
  })
}

export const filmLength = (chapters: readonly DemoChapter[]) =>
  chapters.reduce((total, chapter) => total + chapter.length, 0)

/** The last of several stretches, in order, that has begun; the first one before any has. */
function begun(starts: readonly number[], seconds: number) {
  return Math.max(0, starts.filter((start) => start <= seconds).length - 1)
}

/** The clip and the second in it that a second of the whole film falls on. */
export function placeInFilm(chapters: readonly DemoChapter[], seconds: number) {
  const at = begun(
    chapters.map((chapter) => chapter.start),
    seconds,
  )
  const chapter = chapters[at]
  return { chapter: at, time: chapter ? Math.min(Math.max(seconds - chapter.start, 0), chapter.length) : 0 }
}

/** Which situation a clip is in at a second of it. */
export const caseAt = (chapter: DemoChapter, time: number) =>
  begun(
    chapter.cases.map((shown) => shown.at),
    time,
  )

/** What to point out at a second of a clip, and whether the picture runs slowed down there. */
export function shownAt(chapter: DemoChapter, time: number) {
  const shown = chapter.cases[caseAt(chapter, time)]
  return {
    moments: shown?.moments.filter((moment) => moment.at <= time && time < moment.until) ?? [],
    slow: shown?.slow.some((range) => range.from <= time && time < range.until) ?? false,
  }
}

/** The situation before or after the one being watched, across clips; null past either end. */
export function neighbourCase(chapters: readonly DemoChapter[], chapter: number, shown: number, step: 1 | -1) {
  const within = chapters[chapter]?.cases[shown + step]
  if (within) return { chapter, time: within.at }
  const next = chapters[chapter + step]
  if (!next) return null
  return { chapter: chapter + step, time: step === 1 ? 0 : (next.cases.at(-1)?.at ?? 0) }
}
