import type { LibraryVideo } from "@aov/ui/lib/video-library"
import type { PublicVideo } from "../../../components/videos/video-model"

/** The parts of the hero's video section, in the order its tabs show them. */
export type VideoShelf = "GUIDES" | "TIPS" | "SHORTS" | "MORE" | "WIKI"

export const VIDEO_SHELVES: readonly VideoShelf[] = ["GUIDES", "TIPS", "SHORTS", "MORE", "WIKI"]

export const SHELF_NAMES: Record<VideoShelf, readonly [string, string]> = {
  GUIDES: ["Tâm điểm & hướng dẫn", "Spotlights & guides"],
  TIPS: ["Mẹo hay", "Tips"],
  SHORTS: ["Shorts", "Shorts"],
  MORE: ["Video khác", "More videos"],
  WIKI: ["Wiki chọn lọc", "Wiki picks"],
}

/** One list the page read of the official channels' library: its newest videos and how many there are in all. */
export interface LibraryList {
  items: readonly LibraryVideo[]
  totalElements: number
}

/** What the hero's page read of the library for the hero: the official channels' lists and the creators' tips. */
export interface HeroLibrary {
  shorts: LibraryList
  videos: LibraryList
  spotlights: LibraryList
  guides: LibraryList
  /** Optional so that a page read before creators' tips existed still reads. */
  tips?: LibraryList
}

/**
 * A TikTok link an editor gave the hero as a guide. TikTok has no reading of its own (ADR-057), so editors paste its
 * links in Admin and they join the creators' tips instead of the Wiki's picks.
 */
export const isTikTokTip = (video: Pick<PublicVideo, "provider" | "purpose">) =>
  video.provider === "TIKTOK" && (video.purpose === "GUIDE_BASIC" || video.purpose === "GUIDE_ADVANCED")

const NO_LIST: LibraryList = { items: [], totalElements: 0 }
const SHELVED = new Set<LibraryVideo["category"]>(["HERO", "GUIDE"])

/**
 * The hero's videos by shelf, with how many each shelf stands for. A shelf shows the newest few; its count is every
 * video of its kind the channels hold, so the tabs add up to the section's total. The spotlights on the hero lead the
 * guides; other videos are the long ones of any other category. The creators' tips are split into long videos and
 * Shorts, which play in different players; the TikTok links editors pasted count with them. The Wiki's own picks are
 * counted as they are.
 */
export function heroShelves(library: HeroLibrary | undefined, wikiCount: number, tikTokCount = 0) {
  const { shorts, videos, spotlights, guides } = library ?? {
    shorts: NO_LIST,
    videos: NO_LIST,
    spotlights: NO_LIST,
    guides: NO_LIST,
  }
  const tips = library?.tips ?? NO_LIST
  const seen = new Set<string>()
  const guideItems = [...spotlights.items, ...guides.items].filter(
    (video) => !seen.has(video.id) && !!seen.add(video.id),
  )
  const more = videos.items.filter((video) => !SHELVED.has(video.category))
  const counts: Record<VideoShelf, number> = {
    GUIDES: Math.max(guideItems.length, spotlights.totalElements + guides.totalElements),
    // The library page lists official channels only, so the tips shelf counts the tips it can show.
    TIPS: tips.items.length + tikTokCount,
    SHORTS: Math.max(shorts.items.length, shorts.totalElements),
    MORE: Math.max(more.length, videos.totalElements - spotlights.totalElements - guides.totalElements),
    WIKI: wikiCount,
  }
  return {
    guides: guideItems,
    tips: tips.items.filter((video) => video.form !== "SHORT"),
    tipShorts: tips.items.filter((video) => video.form === "SHORT"),
    shorts: shorts.items,
    more,
    counts,
    total: counts.GUIDES + counts.TIPS + counts.SHORTS + counts.MORE + counts.WIKI,
    spotlight: spotlights.items[0] ?? null,
  }
}

/** The shelves that hold something, in order; the first is the one the section opens on. */
export function filledShelves(counts: Record<VideoShelf, number>) {
  return VIDEO_SHELVES.filter((shelf) => counts[shelf] > 0)
}
