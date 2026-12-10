import {
  freshVideos,
  isRecentVideo,
  LIBRARY_CATEGORIES,
  SHORTS_FRESH_DAYS,
  type LibraryCategoryRow,
  type LibraryVideo,
} from "@aov/ui/lib/video-library"

/** A shelf with a video of the last month leads the page; the quieter ones follow it. */
const BUSY_DAYS = 30

/**
 * The shelves the start of the library shows, each with only the videos still news for its category. A category with
 * none of those keeps its chip and leaves the shelves. Shelves that had a video this month come first, then the
 * quieter ones, each part in the order of the category chips.
 */
export function freshShelves(rows: readonly LibraryCategoryRow[], now = Date.now()): LibraryCategoryRow[] {
  const byCategory = new Map(rows.map((row) => [row.category, row]))
  const shelves = LIBRARY_CATEGORIES.flatMap((category) => {
    const row = byCategory.get(category)
    if (!row) return []
    const videos = freshVideos(row.videos, now)
    return videos.length ? [{ ...row, videos }] : []
  })
  const busy = (shelf: LibraryCategoryRow) => shelf.videos.some((video) => isRecentVideo(video, BUSY_DAYS, now))
  return [...shelves.filter(busy), ...shelves.filter((shelf) => !busy(shelf))]
}

/** The Shorts of the last month, for the start of the library. */
export const freshShorts = (shorts: readonly LibraryVideo[], now = Date.now()) =>
  shorts.filter((video) => isRecentVideo(video, SHORTS_FRESH_DAYS, now))
