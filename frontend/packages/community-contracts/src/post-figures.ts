import type { FeedPost } from "./pages"

/** What Admin tells posts apart by within a period (ADR-093). A like is any reaction that still stands. */
export type PostMeasure = "VIEWS" | "LIKES"

/** What one day of Vietnam's calendar had, written `YYYY-MM-DD`. */
export type FigureDay = { day: string; views: number; likes: number }

/**
 * The views and likes within the last days, today included, and within as many days just before them. `viewsSince` is the
 * first day the site counted views: what lies before it is unknown, not zero. `days` names every day.
 */
export type PostFigures = {
  views: number
  viewsBefore: number
  likes: number
  likesBefore: number
  viewsSince: string | null
  days: FigureDay[]
}

/** A post on Admin's desk; `amount` is what a ranked list ranks it by, null in one that comes newest first. */
export type DeskPost = FeedPost & { amount: number | null }

/** A page, or with `page` null a member, by the views or likes their posts had within a period. */
export type TopWriter = {
  name: string
  page: FeedPost["page"]
  /** Opens the member's page, unless they hide it. */
  memberId: string | null
  /** Their posts that had any. */
  posts: number
  amount: number
}
