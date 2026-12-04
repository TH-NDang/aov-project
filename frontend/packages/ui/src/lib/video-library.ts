/**
 * The video library of official YouTube channels (ADR-047), as the Wiki shows it and Admin edits it: answer shapes,
 * names of the categories in both languages, and the small helpers both apps draw it with.
 */

export type LibraryForm = "VIDEO" | "SHORT" | "LIVE"
export type LibraryStatus = "PUBLISHED" | "DRAFT" | "HIDDEN"
export type LibraryCategory =
  "HIGHLIGHT" | "GUIDE" | "HERO" | "SKIN" | "LORE" | "UPDATE" | "ESPORTS" | "EVENT" | "OTHER"

/** A channel the library reads; `pageCode` names its published Stream page, when it has one. */
export interface LibraryChannel {
  id: string
  title: string
  handle: string | null
  avatarUrl: string | null
  pageCode: string | null
  url: string
}

/** A video the Wiki shows; `id` is its YouTube id. */
export interface LibraryVideo {
  id: string
  form: Exclude<LibraryForm, "LIVE">
  category: LibraryCategory
  title: string
  publishedAt: string
  durationSeconds: number | null
  viewCount: number | null
  heroIds: string[]
  channel: LibraryChannel
}

export interface LibraryCategoryRow {
  category: LibraryCategory
  total: number
  videos: LibraryVideo[]
}

export interface LibraryOverview {
  channels: LibraryChannel[]
  shortCount: number
  shorts: LibraryVideo[]
  categories: LibraryCategoryRow[]
}

/** The order readers browse the categories in: what to watch for play first, background last. */
export const LIBRARY_CATEGORIES: readonly LibraryCategory[] = [
  "HIGHLIGHT",
  "GUIDE",
  "HERO",
  "SKIN",
  "UPDATE",
  "ESPORTS",
  "LORE",
  "EVENT",
  "OTHER",
]

const CATEGORY_NAMES: Record<LibraryCategory, readonly [string, string]> = {
  HIGHLIGHT: ["Highlight", "Highlights"],
  GUIDE: ["Hướng dẫn", "Guides"],
  HERO: ["Tướng mới", "New heroes"],
  SKIN: ["Trang phục", "Skins"],
  LORE: ["Cốt truyện", "Lore"],
  UPDATE: ["Cập nhật", "Updates"],
  ESPORTS: ["Giải đấu", "Esports"],
  EVENT: ["Sự kiện", "Events"],
  OTHER: ["Khác", "Other"],
}

export function libraryCategoryName(category: LibraryCategory, locale: string) {
  return CATEGORY_NAMES[category][locale === "en-US" ? 1 : 0]
}

export const isLibraryCategory = (value: string | null | undefined): value is LibraryCategory =>
  !!value && value in CATEGORY_NAMES

/**
 * A still of the video. A Short has a tall still of its own ("oardefault"), which some uploads lack: draw it with
 * `libraryThumbnail(id, "hq")` as the fallback.
 */
export function libraryThumbnail(youtubeId: string, size: "tall" | "hq" | "mq" | "wide" = "hq") {
  const name = size === "tall" ? "oardefault" : size === "wide" ? "hq720" : `${size}default`
  return `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/${name}.jpg`
}

export const libraryWatchUrl = (video: Pick<LibraryVideo, "id" | "form">) =>
  video.form === "SHORT"
    ? `https://www.youtube.com/shorts/${encodeURIComponent(video.id)}`
    : `https://www.youtube.com/watch?v=${encodeURIComponent(video.id)}`

/** The player of one video inside the page, from the cookie-free host. A Short loops, as it does on YouTube. */
export function libraryEmbedUrl(video: Pick<LibraryVideo, "id" | "form">, autoplay = true) {
  const query = new URLSearchParams({ rel: "0", playsinline: "1", modestbranding: "1" })
  if (autoplay) query.set("autoplay", "1")
  if (video.form === "SHORT") {
    query.set("loop", "1")
    query.set("playlist", video.id)
  }
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video.id)}?${query}`
}

/** A view count in short form, such as "1.2M views". */
export function compactViews(count: number | null | undefined, locale: string) {
  if (count == null) return null
  const number = new Intl.NumberFormat(locale === "en-US" ? "en-US" : "vi-VN", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(count)
  return locale === "en-US" ? `${number} views` : `${number} lượt xem`
}

const AGO_STEPS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 86_400],
  ["month", 30 * 86_400],
  ["week", 7 * 86_400],
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
]

/** How long ago a video went up, as YouTube says it, such as "2 weeks ago". */
export function publishedAgo(publishedAt: string, locale: string, now = Date.now()) {
  const seconds = Math.max(0, (now - Date.parse(publishedAt)) / 1000)
  const format = new Intl.RelativeTimeFormat(locale === "en-US" ? "en-US" : "vi-VN", { numeric: "auto" })
  for (const [unit, size] of AGO_STEPS) {
    if (seconds >= size) return format.format(-Math.floor(seconds / size), unit)
  }
  return format.format(0, "minute")
}

/** A length as the player shows it: 0:42, 12:05, 1:02:03. */
export function clockLength(seconds: number | null | undefined) {
  if (!seconds) return null
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = String(Math.floor(seconds % 60)).padStart(2, "0")
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`
}
