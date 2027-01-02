import type { YouTubeVideo } from "@aov/community-contracts"

const DAY = 86_400_000
const MONTH = 30 * DAY
const YEAR = 365 * DAY
/** A channel without a new video for this long is resting, and is not suggested any more. */
const QUIET = 6 * MONTH
/** From here on a reader should not wait for it. */
const STOPPED = YEAR

/**
 * Whether a channel still puts out videos about the game: `quiet` for half a year, `stopped` for a year, or `elsewhere`
 * when what it puts out now is about another game.
 */
export type ChannelState = "active" | "quiet" | "stopped" | "elsewhere"
export type ChannelActivity = {
  state: ChannelState
  /** When the last video came out, or the last one about this game for a channel that moved on; null when unknown. */
  since: string | null
  /** Whether the last videos were about another game. */
  otherGame: boolean
}

type Upload = Pick<YouTubeVideo, "publishedAt" | "broadcast" | "otherGame">

/** What there is to watch; one that is only announced is no sign that the channel is alive. */
export const released = <T extends Upload>(videos: readonly T[]) =>
  videos.filter((video) => video.broadcast !== "UPCOMING")

/** The videos about Arena of Valor, or about nothing a title tells. */
export const ours = <T extends Upload>(videos: readonly T[]) => videos.filter((video) => !video.otherGame)

const latest = (videos: readonly Upload[]) =>
  videos.reduce<string | null>(
    (last, { publishedAt }) => (last && Date.parse(last) >= Date.parse(publishedAt) ? last : publishedAt),
    null,
  )

/** Read from the newest uploads of a channel; null for one without any. */
export function channelActivity(videos: readonly Upload[], now = Date.now()): ChannelActivity | null {
  const shown = released(videos)
  const last = latest(shown)
  if (!last) return null
  const silent = now - Date.parse(last)
  const about = latest(ours(shown))
  const otherGame = !!shown.find(({ publishedAt }) => publishedAt === last)?.otherGame
  if (shown.some(({ broadcast, otherGame }) => broadcast === "LIVE" && !otherGame))
    return { state: "active", since: last, otherGame: false }
  if (silent >= STOPPED) return { state: "stopped", since: last, otherGame }
  if (silent >= QUIET) return { state: "quiet", since: last, otherGame }
  if (!about || now - Date.parse(about) >= QUIET) return { state: "elsewhere", since: about, otherGame: true }
  return { state: "active", since: last, otherGame }
}

/** The state of a channel that is not one to wait for; null for one that still publishes, and for an unknown one. */
export function restOf(channel: { videos: readonly Upload[] } | undefined, now?: number) {
  const activity = channelActivity(channel?.videos ?? [], now)
  return activity && activity.state !== "active" ? activity : null
}

/** How long a channel has been silent, in whole years from the first one on and in months before it. */
export function silence(since: string, now = Date.now()): { years: number } | { months: number } {
  const silent = now - Date.parse(since)
  return silent >= YEAR ? { years: Math.floor(silent / YEAR) } : { months: Math.min(11, Math.floor(silent / MONTH)) }
}
