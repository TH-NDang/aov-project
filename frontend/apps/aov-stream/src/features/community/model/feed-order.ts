import type { ActivePage, FeedPost, FeedVideo } from "@aov/community-contracts"

/** Posts between two parts made of videos, so what people write leads. */
const POSTS_BETWEEN = 4
/** Creators whose newest video the part about them holds, one each; fewer than two make no part. */
const CREATORS = 4
const CREATORS_AT_LEAST = 2
const DAY = 86_400_000

/** A part of the feed made of videos: one on its own, the row of Shorts, or the creators' newest. */
export type VideoPart =
  { kind: "video"; video: FeedVideo } | { kind: "shorts" } | { kind: "creators"; videos: FeedVideo[] }
export type FeedPart = { kind: "post"; item: FeedPost } | VideoPart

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
 * The parts made of videos in the order the feed shows them: the newest official video, the Shorts, the creators'
 * newest side by side, then every other video on its own. What leads is picked from the first page alone, so a later
 * page never moves what the reader has seen. The feed about one subject has no part for creators: `creators` is false.
 */
export function videoParts(
  pages: readonly (readonly FeedVideo[])[],
  { shorts, creators }: { shorts: boolean; creators: boolean },
): VideoPart[] {
  const first = pages[0] ?? []
  const lead = (creators ? first.find((video) => video.channel.official) : undefined) ?? first[0]
  const others = first.filter((video) => video !== lead && !video.channel.official)
  const newest = creators ? distinct(others, (video) => video.channel.id).slice(0, CREATORS) : []
  const group = newest.length >= CREATORS_AT_LEAST ? newest : []
  const used = new Set([lead, ...group].map((video) => video?.id))
  const rest = distinct(pages.flat(), (video) => video.id).filter((video) => !used.has(video.id))
  return [
    ...(lead ? [{ kind: "video" as const, video: lead }] : []),
    ...(shorts ? [{ kind: "shorts" as const }] : []),
    ...(group.length ? [{ kind: "creators" as const, videos: group }] : []),
    ...rest.map((video) => ({ kind: "video" as const, video })),
  ]
}

/** The feed: posts, with a part made of videos after every few; once the posts end (`ended`), the parts left over. */
export function feedParts(posts: readonly FeedPost[], ended: boolean, videos: readonly VideoPart[]): FeedPart[] {
  const parts: FeedPart[] = []
  let next = 0
  distinct(posts, ({ post }) => post.id).forEach((item, at) => {
    parts.push({ kind: "post", item })
    if ((at + 1) % POSTS_BETWEEN === 0 && next < videos.length) parts.push(videos[next++]!)
  })
  return ended ? [...parts, ...videos.slice(next)] : parts
}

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
