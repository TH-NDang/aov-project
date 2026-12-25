import { pickTranslation } from "@aov/ui/lib/translation-fallback"
import type { TermClip, TermClipSide } from "./term-clips-api.ts"

/** A clip as the page draws it, in the reader's language. */
export interface ClipReading {
  video: string
  still: string
  width: number
  height: number
  speed: number
  /** Two sides compare the same moment without and with the stat; one side is a single picture. */
  sides: TermClipSide[]
}

/**
 * The clip of a term for a reader of `locale`, or undefined when it cannot be drawn: a file is missing, or the still
 * has no size, without which the card would jump once the picture arrives.
 */
export function readClip(clip: TermClip | undefined, locale: string): ClipReading | undefined {
  const video = clip?.video.currentVersion?.url
  const still = clip?.still.currentVersion
  const sides = pickTranslation(clip?.captions, locale)?.sides
  if (!clip || !video || !still?.url || !still.width || !still.height || !sides?.length) return undefined
  return { video, still: still.url, width: still.width, height: still.height, speed: clip.speed, sides }
}

/** The clips by the term they show, for a reader of `locale`. */
export function clipsByTerm(clips: readonly TermClip[] | undefined, locale: string) {
  return new Map(
    (clips ?? []).flatMap((clip) => {
      const reading = readClip(clip, locale)
      return reading ? [[clip.referenceKey, reading] as const] : []
    }),
  )
}

/** Whether a clip runs faster or slower than the game, so the page can say so; undefined at the game's own speed. */
export const clipPace = (speed: number) => (speed > 1 ? "fast" : speed < 1 ? "slow" : undefined)

/** How far the two pictures of a comparison may run apart, in seconds, before the second is moved to the first. */
const DRIFT = 0.08

/**
 * Where the second picture of a comparison should jump to, or undefined when it keeps up. Around the start of a turn
 * one picture has begun again and the other is about to, which is as close as the same moment.
 */
export function driftFix(leader: number, follower: number, duration: number) {
  const apart = Math.abs(leader - follower)
  return Math.min(apart, Math.abs(duration - apart)) > DRIFT ? leader : undefined
}
