import type { ActivePage, FeedPost, FeedVideo } from "@aov/community-contracts"

/** Posts between two videos of the official channels, so what people write leads. */
const POSTS_BETWEEN = 4
/** Creators whose newest video the feed shows, one each. */
const CREATORS = 12
const DAY = 86_400_000

export type FeedEntry = { kind: "post"; item: FeedPost } | { kind: "video"; video: FeedVideo }
/** A row of the list with a name of its own. */
export type FeedRow = "topics" | "shorts" | "creators" | "regions"
export type FeedPart = FeedEntry | { kind: "row"; row: FeedRow }

/** How many entries stand over each row. The places never change, so neither many posts nor none move a row. */
export const FEED_ROWS: readonly (readonly [over: number, row: FeedRow])[] = [
  [1, "topics"],
  [2, "creators"],
  [4, "shorts"],
  [7, "regions"],
]

/** The rows that stand beside the list instead where there is a column for them. */
export const BESIDE: ReadonlySet<FeedRow> = new Set(["topics", "shorts", "regions"])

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

/** Whether a page posted or published within the last day, which rings it. */
export const isNew = (latestAt: string, now = Date.now()) => now - Date.parse(latestAt) < DAY

/** The pages that posted lately, those the reader follows first; each side keeps the service's order. */
export const followedFirst = (pages: readonly ActivePage[], followed: ReadonlySet<string> | null) =>
  followed ? [...pages.filter(({ id }) => followed.has(id)), ...pages.filter(({ id }) => !followed.has(id))] : pages

/**
 * The Shorts to swipe through from one on: the list as it is where its first page holds the one opened, which newer
 * ones may stand before; otherwise that one first, then the list.
 */
export function shortsFrom(opened: FeedVideo, pages: readonly (readonly FeedVideo[])[]) {
  const listed = pages[0]?.some((short) => short.id === opened.id)
  return distinct(listed ? pages.flat() : [opened, ...pages.flat()], (short) => short.id)
}
