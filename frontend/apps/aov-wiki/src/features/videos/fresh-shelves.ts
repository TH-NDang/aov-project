import {
  freshVideos,
  isRecentVideo,
  LIBRARY_CATEGORIES,
  SHORTS_FRESH_DAYS,
  type LibraryCategoryRow,
  type LibraryVideo,
} from "@aov/ui/lib/video-library"

/**
 * The shelves the start of the library shows, in the order of the category chips: each with only the videos still
 * news for its category. A category with none of those keeps its chip and leaves the shelves.
 */
export function freshShelves(rows: readonly LibraryCategoryRow[], now = Date.now()): LibraryCategoryRow[] {
  const byCategory = new Map(rows.map((row) => [row.category, row]))
  return LIBRARY_CATEGORIES.flatMap((category) => {
    const row = byCategory.get(category)
    if (!row) return []
    const videos = freshVideos(row.videos, now)
    return videos.length ? [{ ...row, videos }] : []
  })
}

/** The Shorts of the last month, for the start of the library. */
export const freshShorts = (shorts: readonly LibraryVideo[], now = Date.now()) =>
  shorts.filter((video) => isRecentVideo(video, SHORTS_FRESH_DAYS, now))
