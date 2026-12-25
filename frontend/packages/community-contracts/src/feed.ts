import type { ProfileKind } from "./pages"

/** How a video of the feed is watched: across the screen, or upright in a list that swipes. */
export type FeedVideoForm = "VIDEO" | "SHORT"
/** Who published a video of the feed; `pageId` and `pageCode` name the channel's page on Stream, when it has one. */
export type FeedVideoChannel = {
  id: string
  name: string
  avatarUrl: string | null
  url: string
  official: boolean
  pageId: string | null
  pageCode: string | null
}
/**
 * A video of the feed (03, ADR-073): of an official channel or of a creator's page. `id` is its YouTube id and
 * `subjects` the heroes its title names, each `hero:id`.
 */
export type FeedVideo = {
  id: string
  form: FeedVideoForm
  title: string
  publishedAt: string
  durationSeconds: number | null
  viewCount: number | null
  broadcast: "LIVE" | null
  subjects: string[]
  channel: FeedVideoChannel
}
/** A page that posted or published a video lately, with when it last did. */
export type ActivePage = {
  id: string
  code: string
  kind: ProfileKind
  name: string
  avatarUrl: string | null
  official: boolean
  latestAt: string
}
/** A subject several voices talk about this week: how many they are, and in how many videos and posts. */
export type FeedTopic = { subject: string; voices: number; videos: number; posts: number }
