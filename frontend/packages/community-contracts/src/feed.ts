import type { YouTubeBroadcast } from "./channels"
import type { FeedPost, ProfileKind } from "./pages"

/** How a video of the feed is watched: across the screen, or upright in a list that swipes. */
export type FeedVideoForm = "VIDEO" | "SHORT"
/**
 * Who published a video of the feed; `pageId` and `pageCode` name the channel's page on Stream, when it has one,
 * `pageKind` tells a player's from a creator's, and `region` is the region that page names, as a two-letter code; null
 * for a channel of no single region.
 */
export type FeedVideoChannel = {
  id: string
  name: string
  avatarUrl: string | null
  url: string
  official: boolean
  pageId: string | null
  pageCode: string | null
  pageKind?: ProfileKind | null
  region: string | null
}
/**
 * A video of the feed (03, ADR-073): of an official channel or of a creator's or player's page. `id` is its YouTube id and
 * `subjects` the heroes its title names, each `hero:id`. `viewCount` of a broadcast that is on is how many follow it.
 */
export type FeedVideo = {
  id: string
  form: FeedVideoForm
  title: string
  publishedAt: string
  durationSeconds: number | null
  viewCount: number | null
  broadcast: YouTubeBroadcast | null
  subjects: string[]
  channel: FeedVideoChannel
}
/**
 * A page that posted, published a video or went live lately, with when it last did; `region` is the two-letter code of
 * the region it speaks to, null for one of no single region.
 */
export type ActivePage = {
  id: string
  code: string
  kind: ProfileKind
  name: string
  avatarUrl: string | null
  official: boolean
  region: string | null
  latestAt: string
}
/**
 * A broadcast that is on or due (ADR-089). `id` is its YouTube id, null for one a page announced elsewhere; `viewers`
 * is how many follow it now, where its channel tells.
 */
export type LiveVideo = {
  id: string | null
  title: string
  startsAt: string | null
  viewers: number | null
  channel: FeedVideoChannel
}
/** What the site's channels broadcast now, soon and lately; `checkedAt` is null until the service has asked YouTube. */
export type LiveNow = { live: LiveVideo[]; upcoming: LiveVideo[]; ended: FeedVideo[]; checkedAt: string | null }
/**
 * An official channel that still publishes, with its newest long video; the counts and the video are null until the
 * service has read them from YouTube.
 */
export type OfficialChannel = {
  channel: FeedVideoChannel
  subscribers: number | null
  latestAt: string | null
  newest: FeedVideo | null
}
/** What the reader's history holds (ADR-093): a post they read or a video they watched, never both. */
export type SeenItem = { seenAt: string; post: FeedPost | null; video: FeedVideo | null }
/**
 * How far the account watched a video: the second it was left at, when a broadcast that was on was left, and whether it
 * was once seen to its end.
 */
export type WatchedPlace = { id: string; second: number; leftAt: string | null; done: boolean; seenAt: string }
