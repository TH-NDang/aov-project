import type { LibraryVideo } from "@aov/ui/lib/video-library"

/** The parts of the hero's video section, in the order its tabs show them. */
export type VideoShelf = "GUIDES" | "VIEWS" | "SHORTS" | "MORE" | "WIKI" | "OLD"

export const VIDEO_SHELVES: readonly VideoShelf[] = ["GUIDES", "VIEWS", "SHORTS", "MORE", "WIKI", "OLD"]

export const SHELF_NAMES: Record<VideoShelf, readonly [string, string]> = {
  GUIDES: ["Tâm điểm & hướng dẫn", "Spotlights & guides"],
  VIEWS: ["Góc nhìn tuyển thủ", "Player POV"],
  SHORTS: ["Shorts", "Shorts"],
  MORE: ["Video khác", "More videos"],
  WIKI: ["Wiki chọn lọc", "Wiki picks"],
  OLD: ["Nội dung cũ", "Outdated"],
}

/** One list the page read of the official channels' library: its newest videos and how many there are in all. */
export interface LibraryList {
  items: readonly LibraryVideo[]
  totalElements: number
}

/** What the hero's page read of the official channels' library for the hero. */
export interface HeroLibrary {
  shorts: LibraryList
  videos: LibraryList
  spotlights: LibraryList
  guides: LibraryList
  /** Videos that follow a player through a match, this hero among those played. */
  views: LibraryList
}

const NO_LIST: LibraryList = { items: [], totalElements: 0 }
const SHELVED = new Set<LibraryVideo["category"]>(["HERO", "GUIDE", "PLAYER_VIEW"])

/**
 * The hero's videos by shelf, with how many each shelf stands for. A shelf shows the newest few; its count is every
 * video of its kind the channels hold, so the tabs add up to the section's total. The spotlights on the hero lead the
 * guides, and the players' views follow them; other videos are the long ones of any other category. The Wiki's own picks
 * are counted as they are.
 *
 * A spotlight or guide from before the hero's abilities last changed (`isOld`) no longer teaches the hero right: it
 * leaves the guides for a shelf of its own at the end, and is never the spotlight on the hero's artwork.
 */
export function heroShelves(
  library: HeroLibrary | undefined,
  wikiCount: number,
  isOld: (video: LibraryVideo) => boolean = () => false,
) {
  const { shorts, videos, spotlights, guides, views } = library ?? {
    shorts: NO_LIST,
    videos: NO_LIST,
    spotlights: NO_LIST,
    guides: NO_LIST,
    views: NO_LIST,
  }
  const seen = new Set<string>()
  const teaching = [...spotlights.items, ...guides.items].filter((video) => !seen.has(video.id) && !!seen.add(video.id))
  const current = teaching.filter((video) => !isOld(video))
  const old = teaching.filter(isOld)
  const more = videos.items.filter((video) => !SHELVED.has(video.category))
  // The lists come newest first, so once one of them reaches the old videos, the ones it left out are old too.
  const unread = Math.max(0, spotlights.totalElements + guides.totalElements - teaching.length)
  const counts: Record<VideoShelf, number> = {
    GUIDES: current.length + (old.length ? 0 : unread),
    VIEWS: Math.max(views.items.length, views.totalElements),
    SHORTS: Math.max(shorts.items.length, shorts.totalElements),
    MORE: Math.max(
      more.length,
      videos.totalElements - spotlights.totalElements - guides.totalElements - views.totalElements,
    ),
    WIKI: wikiCount,
    OLD: old.length + (old.length ? unread : 0),
  }
  return {
    guides: current,
    views: views.items,
    shorts: shorts.items,
    more,
    old,
    counts,
    total: VIDEO_SHELVES.reduce((sum, shelf) => sum + counts[shelf], 0),
    spotlight: spotlights.items.find((video) => !isOld(video)) ?? null,
  }
}

/** The shelves that hold something, in order; the first is the one the section opens on. */
export function filledShelves(counts: Record<VideoShelf, number>) {
  return VIDEO_SHELVES.filter((shelf) => counts[shelf] > 0)
}
