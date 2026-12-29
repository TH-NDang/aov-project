import type { ActivePage, FeedPost, FeedVideo } from "@aov/community-contracts"
import { GLOBAL_REGION, regionFor } from "../../../lib/home-region.ts"
import { isUnseen, type SeenPages } from "../../../lib/seen-pages.ts"

/** Posts between two videos of the official channels, so what people write leads. */
const POSTS_BETWEEN = 4
/** Creators whose newest video the feed shows, one each. */
const CREATORS = 12
const DAY = 86_400_000

export type FeedEntry = { kind: "post"; item: FeedPost } | { kind: "video"; video: FeedVideo }
/** A row of the list with a name of its own. */
export type FeedRow = "shorts" | "creators" | "regions"
export type FeedPart = FeedEntry | { kind: "row"; row: FeedRow }

/** How many entries stand over each row. The places never change, so neither many posts nor none move a row. */
export const FEED_ROWS: readonly (readonly [over: number, row: FeedRow])[] = [
  [2, "creators"],
  [4, "shorts"],
  [7, "regions"],
]

/** The rows that stand beside the list instead where there is a column for them. */
export const BESIDE: ReadonlySet<FeedRow> = new Set(["shorts", "regions"])

/** The first item of each key, in the order they came. */
function distinct<T>(items: readonly T[], keyOf: (item: T) => string) {
  const seen = new Set<string>()
  return items.filter((item) => {
    const known = seen.has(keyOf(item))
    seen.add(keyOf(item))
    return !known
  })
}

/**
 * The entries of the feed: posts, with a video after every fourth; once the posts end (`ended`), the videos left over.
 * Those already `shown` above the list are not in it again.
 */
export function feedEntries(
  posts: readonly FeedPost[],
  ended: boolean,
  videos: readonly (readonly FeedVideo[])[],
  shown?: ReadonlySet<string>,
): FeedEntry[] {
  const left = distinct(videos.flat(), ({ id }) => id)
    .filter(({ id }) => !shown?.has(id))
    .map((video) => ({ kind: "video" as const, video }))
  const entries: FeedEntry[] = []
  distinct(posts, ({ post }) => post.id).forEach((item, at) => {
    entries.push({ kind: "post", item })
    if ((at + 1) % POSTS_BETWEEN === 0 && left.length) entries.push(left.shift()!)
  })
  return ended ? [...entries, ...left] : entries
}

/** The entries with each row at its place; a row whose place the feed never reaches ends it. */
export function withRows(entries: readonly FeedEntry[], rows = FEED_ROWS): FeedPart[] {
  const parts: FeedPart[] = []
  let next = 0
  entries.forEach((entry, at) => {
    parts.push(entry)
    for (; next < rows.length && rows[next]![0] === at + 1; next++) parts.push({ kind: "row", row: rows[next]![1] })
  })
  return [...parts, ...rows.slice(next).map(([, row]) => ({ kind: "row" as const, row }))]
}

/** The newest video of each creator, those who put one out last first. */
export const creatorsNewest = (videos: readonly FeedVideo[]) =>
  distinct(videos, (video) => video.channel.id).slice(0, CREATORS)

/** Whether something was posted or published within the last day. */
export const isNew = (latestAt: string, now = Date.now()) => now - Date.parse(latestAt) < DAY

/** Pages the row over the feed holds; the page behind it has every channel. */
const PAGES = 24

/** A page of the row over the feed: whether it is broadcasting, and whether it is ringed for something new. */
export type RowPage = { page: ActivePage; live: boolean; fresh: boolean }

/**
 * The pages that posted lately in the order they matter to the reader: those they follow, the official channels of
 * their region (`home`), the others of that region, those of other regions, and last the ones they have caught up
 * with. In each group one that is `live` leads, then the latest. A live page is never one they have caught up with.
 */
export function pagesRow(
  pages: readonly ActivePage[],
  {
    home,
    followed,
    seen,
    live,
    now = Date.now(),
  }: {
    home: string | null
    followed: ReadonlySet<string> | null
    seen: SeenPages
    live: ReadonlySet<string>
    now?: number
  },
): RowPage[] {
  const regionOf = (page: ActivePage) => page.region ?? GLOBAL_REGION
  const near = regionFor(home, pages.map(regionOf))
  const place = ({ page, live, unseen }: { page: ActivePage; live: boolean; unseen: boolean }) =>
    !unseen && !live ? 4 : followed?.has(page.id) ? 0 : regionOf(page) !== near ? 3 : page.official ? 1 : 2
  return pages
    .map((page) => ({ page, live: live.has(page.id), unseen: isUnseen(seen, page) }))
    .sort(
      (a, b) =>
        place(a) - place(b) ||
        Number(b.live) - Number(a.live) ||
        Date.parse(b.page.latestAt) - Date.parse(a.page.latestAt),
    )
    .slice(0, PAGES)
    .map(({ page, live, unseen }) => ({ page, live, fresh: live || (unseen && isNew(page.latestAt, now)) }))
}

/**
 * The Shorts to swipe through from one on: the list as it is where its first page holds the one opened, which newer
 * ones may stand before; otherwise that one first, then the list.
 */
export function shortsFrom(opened: FeedVideo, pages: readonly (readonly FeedVideo[])[]) {
  const listed = pages[0]?.some((short) => short.id === opened.id)
  return distinct(listed ? pages.flat() : [opened, ...pages.flat()], (short) => short.id)
}
