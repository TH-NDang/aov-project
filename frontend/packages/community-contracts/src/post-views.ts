import type { FeedPost } from "./pages"

/** The views of one day of Vietnam's calendar, written `YYYY-MM-DD`. */
export type ViewDay = { day: string; views: number }

/**
 * The views within the last days, today included (ADR-093). `before` counts as many days just before them, and `since`
 * is the first day the site counted anything: what lies before it is unknown, not zero. `days` names every day.
 */
export type ViewReport = { views: number; before: number; since: string | null; days: ViewDay[] }

/** A post ranked by its `views` within a period; `post.views` counts those of all time. */
export type ViewedPost = FeedPost & { views: number }

/** A page, or with `page` null a member, by the views of the posts of theirs that were read within a period. */
export type ViewedWriter = {
  name: string
  page: FeedPost["page"]
  /** Opens the member's page, unless they hide it. */
  memberId: string | null
  posts: number
  views: number
}
