import type { CommunityProfile, ProfileKind, ProfileLink } from "@aov/community-contracts"

const HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"])
/** YouTube's own pages, which are no channel's old vanity address. The service reads links the same way. */
const RESERVED = new Set([
  "watch",
  "shorts",
  "live",
  "embed",
  "playlist",
  "results",
  "feed",
  "redirect",
  "hashtag",
  "post",
  "v",
  "t",
  "gaming",
  "premium",
  "music",
  "kids",
  "account",
  "signin",
  "logout",
  "about",
  "attribution_link",
  "source",
  "sounds",
  "trending",
  "upload",
])
const NAME = /^[\p{L}\p{M}\p{N}_.-]{3,30}$/u

/**
 * Whether a link is one of a YouTube channel, which the site can show itself: `/@handle`, `/channel/UC…`, `/c/name`,
 * `/user/name` or an old `/name` address. A video, a playlist or another site opens where it points.
 */
export function isYouTubeChannel(url: string) {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return false
  }
  if (!/^https?:$/.test(parsed.protocol) || !HOSTS.has(parsed.hostname.toLowerCase())) return false
  const [first, second] = parsed.pathname
    .split("/")
    .filter(Boolean)
    .map((part) => {
      try {
        return decodeURIComponent(part)
      } catch {
        return ""
      }
    })
  if (!first) return false
  if (first.startsWith("@")) return NAME.test(first.slice(1))
  if (first === "channel") return /^UC[\w-]{22}$/.test(second ?? "")
  if (first === "c" || first === "user") return NAME.test(second ?? "")
  return !RESERVED.has(first.toLowerCase()) && NAME.test(first)
}

/** Links YouTube shares a video or a playlist by, which people send when they mean its channel. */
const isVideoLink = (url: string) =>
  /^https?:\/\/(youtu\.be\/|((www|m)\.)?youtube\.com\/(watch|shorts|live|embed|playlist)\b)/i.test(url)

/**
 * The channel a reader typed or pasted: a link, with or without `https://`, or only the `@handle`. `null` while nothing
 * is written; `video` when it is the link of a video, which says nothing of its channel.
 */
export function typedChannel(typed: string): { url: string } | { problem: "video" | "other" } | null {
  const value = typed.trim()
  if (!value) return null
  const url = value.startsWith("@")
    ? `https://www.youtube.com/${value}`
    : /^https?:\/\//i.test(value)
      ? value
      : `https://${value}`
  if (isYouTubeChannel(url)) return { url }
  return { problem: isVideoLink(url) ? "video" : "other" }
}

/** The channel a page shows as its own: the first of its links that names one, the same link the service picks. */
export const channelLinkOf = (profile: CommunityProfile | null | undefined): ProfileLink | null =>
  profile?.content?.links.find((link) => isYouTubeChannel(link.url)) ?? null

/** Kinds drawn with their channel's picture; a player is drawn as a shirt and a circuit as its mark. */
const BORROWERS: ReadonlySet<ProfileKind> = new Set<ProfileKind>(["ORGANIZATION", "PERSON", "TEAM"])

/** The channel a page takes a missing picture from (or a missing cover, with `cover`); null when it lacks none. */
export function lendingChannel(profile: CommunityProfile | null | undefined, cover: boolean): ProfileLink | null {
  if (!profile?.content || !BORROWERS.has(profile.kind)) return null
  const complete = profile.content.avatarUrl && (!cover || profile.content.coverUrl)
  return complete ? null : channelLinkOf(profile)
}
