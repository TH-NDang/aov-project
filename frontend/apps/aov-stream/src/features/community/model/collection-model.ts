import type {
  CollectionItem,
  CollectionItemKindPath,
  CommunityPost,
  MemberCollection,
  PageSlice,
} from "@aov/community-contracts"
import { videoEmbed, videoPoster } from "../../../lib/post-media-model.ts"
import { firstLine } from "../../../lib/reference-model.ts"

/** The kinds in the order every list and count names them. */
export const COLLECTION_KINDS: readonly CollectionItemKindPath[] = ["posts", "videos", "images"]

/** Items a collection holds at most, as the service counts them. */
export const COLLECTION_ITEMS = 200

export const collectionTotal = ({ counts }: Pick<MemberCollection, "counts">) =>
  COLLECTION_KINDS.reduce((sum, kind) => sum + counts[kind], 0)

/**
 * How an item is drawn: its picture if it has one, the words on it, and for a video the platform it plays on. A picture
 * that stands for a video carries the play mark.
 */
export type ItemTile = { picture: string | null; words: string; platform: string | null }

export function itemTile(item: Pick<CollectionItem, "kind" | "post" | "url" | "caption">): ItemTile {
  const post = item.post?.post
  if (post) return postTile(post)
  if (item.kind === "IMAGE") return { picture: item.url, words: item.caption ?? "", platform: null }
  const embed = item.url ? videoEmbed(item.url) : null
  return {
    picture: embed && videoPoster(embed, "hqdefault"),
    words: item.caption ?? "",
    platform: embed ? (embed.kind === "youtube" ? "YouTube" : embed.platform) : null,
  }
}

function postTile(post: Pick<CommunityPost, "title" | "body" | "videoUrl" | "imageUrls">): ItemTile {
  const embed = post.videoUrl ? videoEmbed(post.videoUrl) : null
  return {
    picture: post.imageUrls?.[0] ?? (embed && videoPoster(embed, "hqdefault")),
    words: post.title?.trim() || firstLine(post.body) || "",
    platform: embed ? (embed.kind === "youtube" ? "YouTube" : embed.platform) : null,
  }
}

/** A link somebody pasted, and what it most likely is. `sure` is false for an address that says neither. */
export type PastedLink = { url: string; kind: "VIDEO" | "IMAGE"; sure: boolean }

const PLATFORMS = new Set(["YouTube", "Facebook", "TikTok", "Twitch"])
const VIDEO_FILE = /\.(mp4|webm|mov|m3u8)$/i
const IMAGE_FILE = /\.(jpe?g|png|gif|webp|avif|bmp|svg)$/i

/** The links in a pasted text, one per line or apart by spaces, each once and in order; other words are left out. */
export function pastedLinks(text: string): PastedLink[] {
  const seen = new Set<string>()
  return text.split(/\s+/).flatMap((word) => {
    const link = pastedLink(word.replace(/[,;]+$/, ""))
    if (!link || seen.has(link.url)) return []
    seen.add(link.url)
    return [link]
  })
}

function pastedLink(url: string): PastedLink | null {
  const embed = videoEmbed(url)
  if (!embed) return null
  if (embed.kind === "youtube" || PLATFORMS.has(embed.platform)) return { url, kind: "VIDEO", sure: true }
  const { pathname } = new URL(url)
  if (VIDEO_FILE.test(pathname)) return { url, kind: "VIDEO", sure: true }
  return { url, kind: "IMAGE", sure: IMAGE_FILE.test(pathname) }
}

/**
 * The loaded pages with `item` right before `before`, or at the end when that is null, each page as long as it was. Shown
 * while the move is on its way, so that the tile lands where it was let go.
 */
export function movedItem(pages: readonly PageSlice<CollectionItem>[], item: string, before: string | null) {
  const all = pages.flatMap((page) => page.items)
  const moving = all.find((entry) => entry.id === item)
  if (!moving || item === before) return [...pages]
  const rest = all.filter((entry) => entry.id !== item)
  const at = before === null ? rest.length : rest.findIndex((entry) => entry.id === before)
  rest.splice(at < 0 ? rest.length : at, 0, moving)
  let from = 0
  return pages.map((page) => {
    const items = rest.slice(from, from + page.items.length)
    from += page.items.length
    return { ...page, items }
  })
}

/**
 * Which item a moved one then stands before, to end up at `to`: null for the end, or undefined where there is no such
 * place, or where it lies among items not loaded yet (`more`).
 */
export function itemAfter(items: readonly Pick<CollectionItem, "id">[], from: number, to: number, more: boolean) {
  if (to < 0 || to >= items.length || to === from) return undefined
  if (to < from) return items[to]!.id
  return items[to + 1]?.id ?? (more ? undefined : null)
}
