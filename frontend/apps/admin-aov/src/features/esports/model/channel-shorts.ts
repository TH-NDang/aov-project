import type { YouTubeVideo } from "@aov/community-contracts"
import { normalize } from "@/lib/text"

/** A Short lasts three minutes at most. */
export const SHORT_SECONDS = 180
/** Shorts of a match come out from the day before it (another time zone) to three weeks after. */
const BEFORE_MS = 86_400_000
const AFTER_MS = 21 * 86_400_000

/** The window of upload times a match's Shorts fall in. */
export const shortsWindow = (day: number) => ({ from: day - BEFORE_MS, to: day + AFTER_MS })

/**
 * Whether an upload is a Short: the channel's feed says so of its newest ones, and of older ones only the length tells.
 * A stream is never one.
 */
export const isShort = (video: YouTubeVideo) =>
  !video.broadcast && (video.shortForm || (video.durationSeconds !== null && video.durationSeconds <= SHORT_SECONDS))

/** Words without case, marks or punctuation, so that a team name with accents and one typed in capitals with dashes are the same words. */
const words = (text: string) =>
  normalize(text)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()

/** The title names a team by one of its names, as whole words. */
function names(title: string, teamNames: readonly string[]) {
  const said = ` ${words(title)} `
  return teamNames.some((name) => {
    const named = words(name)
    return named.length > 1 && said.includes(` ${named} `)
  })
}

/** A Short to offer for a fight; `match` when its title names both teams of the match. */
export type ShortChoice = { video: YouTubeVideo; match: boolean }

/**
 * The Shorts a fight of the match can take: those uploaded around the match day, the ones naming both teams first and
 * then the soonest after the match. Without a day, the newest come first.
 */
export function shortChoices(
  videos: readonly YouTubeVideo[],
  day: number | null,
  teams: readonly (readonly string[])[],
): ShortChoice[] {
  const seen = new Set<string>()
  const window = day === null ? null : shortsWindow(day)
  const choices: ShortChoice[] = []
  for (const video of videos) {
    if (seen.has(video.id) || !isShort(video)) continue
    seen.add(video.id)
    const at = Date.parse(video.publishedAt)
    if (window && (at < window.from || at > window.to)) continue
    choices.push({ video, match: teams.length > 0 && teams.every((team) => names(video.title, team)) })
  }
  const time = (choice: ShortChoice) => Date.parse(choice.video.publishedAt)
  return choices.sort(
    (a, b) => Number(b.match) - Number(a.match) || (day === null ? time(b) - time(a) : time(a) - time(b)),
  )
}

/** The channel has been read back far enough: its oldest upload read is older than any Short of the match. */
export const readFarEnough = (videos: readonly YouTubeVideo[], day: number | null) => {
  const oldest = videos.at(-1)
  return day === null || !oldest || Date.parse(oldest.publishedAt) < shortsWindow(day).from
}

/** The address of a Short on YouTube. */
export const shortUrl = (videoId: string) => `https://www.youtube.com/shorts/${videoId}`
