import { localeText, wordsIn } from "@aov/ui/lib/locale-text"
/**
 * The video library of official YouTube channels (ADR-047), as the Wiki shows it and Admin edits it: answer shapes,
 * names of the categories in both languages, and the small helpers both apps draw it with.
 */

export type LibraryForm = "VIDEO" | "SHORT" | "LIVE"
export type LibraryStatus = "PUBLISHED" | "DRAFT" | "HIDDEN"
export type LibraryCategory =
  | "HIGHLIGHT"
  /** Follows one player through a match (ADR-111). */
  | "PLAYER_VIEW"
  | "GUIDE"
  | "HERO"
  | "SKIN"
  | "LORE"
  | "UPDATE"
  | "ESPORTS"
  | "EVENT"
  | "OTHER"

/** A channel the library reads; `pageCode` names its published Stream page, when it has one. */
export interface LibraryChannel {
  id: string
  title: string
  handle: string | null
  avatarUrl: string | null
  pageCode: string | null
  url: string
  /** The language it speaks, such as "zh-TW". */
  locale: string
}

/** One game of a video that follows a player through a match, as its description lists them (ADR-105). */
export interface LibraryGame {
  number: number
  /** Where the game starts in the video. */
  seconds: number
  /** What the channel wrote for the game, mostly the hero's name. */
  pick: string
  /** The hero `pick` names; null when the Wiki knows none by it. */
  heroId: string | null
}

export interface LibraryPlayedTeam {
  id: string
  name: string
  shortName: string | null
  logoUrl: string | null
  logoDarkUrl: string | null
}

/** A recorded match a video shows a player in. */
export interface LibraryPlayedMatch {
  seriesId: string
  competitionId: string
  competitionName: string
  playedAt: string
  /** The player's team first. */
  teams: LibraryPlayedTeam[]
  /** The numbers of the games shown; empty when the video does not say. */
  games: number[]
}

/** Whom a player's-view video follows; `match` is null while it is not certain which match it shows (ADR-111). */
export interface LibraryPlayerMatch {
  playerId: string
  playerName: string
  match: LibraryPlayedMatch | null
}

/** The video of another channel that follows the same player through the same match. */
export interface LibraryVersion {
  id: string
  form: Exclude<LibraryForm, "LIVE">
  title: string
  publishedAt: string
  durationSeconds: number | null
  heroIds: string[]
  games: LibraryGame[]
  channel: LibraryChannel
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
  /** The heroes the title names, then those of its games. */
  heroIds: string[]
  /** In the order they are played; empty for a video whose description lists none. */
  games: LibraryGame[]
  channel: LibraryChannel
  /** Whether it follows a player through a match. */
  playerView: boolean
  /** Whom it follows through a match; null for every other video and while the player is not certain. */
  playerMatch: LibraryPlayerMatch | null
  /** What other channels put out about the same player in the same match. */
  versions: LibraryVersion[]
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
  "PLAYER_VIEW",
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
  PLAYER_VIEW: ["Góc nhìn tuyển thủ", "Player POV"],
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
  return wordsIn(locale, CATEGORY_NAMES[category])
}

const DAY = 86_400_000

/**
 * How many days a video stays news on the start of the library, by what it is about. A broadcast or a play ages in
 * weeks; a skin or a patch with its season; a hero's spotlight, a guide or a story keeps longer. Older videos stay in
 * the full list of their category.
 */
export const LIBRARY_FRESH_DAYS: Readonly<Record<LibraryCategory, number>> = {
  ESPORTS: 30,
  HIGHLIGHT: 60,
  PLAYER_VIEW: 60,
  EVENT: 60,
  OTHER: 60,
  SKIN: 90,
  UPDATE: 90,
  GUIDE: 180,
  HERO: 365,
  LORE: 365,
}

/** Shorts come every day: a month is the start of the library's worth. */
export const SHORTS_FRESH_DAYS = 30

/** Whether a video went up within `days` of `now`. */
export const isRecentVideo = (video: Pick<LibraryVideo, "publishedAt">, days: number, now = Date.now()) =>
  now - Date.parse(video.publishedAt) <= days * DAY

/** The videos of a shelf that are still news: those of its category's {@link LIBRARY_FRESH_DAYS}. */
export function freshVideos<T extends Pick<LibraryVideo, "publishedAt" | "category">>(
  videos: readonly T[],
  now = Date.now(),
) {
  return videos.filter((video) => isRecentVideo(video, LIBRARY_FRESH_DAYS[video.category], now))
}

/** A video list cut where its years change, newest first: each part with the year its videos went up. */
export function videosByYear<T extends Pick<LibraryVideo, "publishedAt">>(videos: readonly T[]) {
  const years: { year: number; videos: T[] }[] = []
  for (const video of videos) {
    const year = new Date(video.publishedAt).getFullYear()
    const last = years.at(-1)
    if (last?.year === year) last.videos.push(video)
    else years.push({ year, videos: [video] })
  }
  return years
}

// Decoration official channels put around a title: emoji, their joiners and selectors, and the bars of a teaser.
const EDGE_MARKS =
  /^[\s\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}\u{1F3FB}-\u{1F3FF}▎|·•\-–—]+|[\s\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}\u{1F3FB}-\u{1F3FF}▎|·•\-–—]+$/gu

// The tags an upload ends with. A number after the mark is the part of a series: "Top plays #8".
const END_TAGS = /(?:\s*#(?!\d+(?![\p{L}\p{N}_]))[\p{L}\p{N}\p{M}_]+)+\s*$/u

const foldName = (text: string) => text.normalize("NFC").toLowerCase()

/**
 * A title as a card shows it: without the channel name an upload ends with (a dash and the channel's title), the tags
 * at its end and the emoji around it. A title that would be left empty stays as it came.
 */
export function libraryTitle(video: { title: string; channel: Pick<LibraryChannel, "title"> }) {
  let title = video.title.normalize("NFC").replace(END_TAGS, "").trim()
  const channel = video.channel.title.trim()
  if (channel) {
    const tail = foldName(title).lastIndexOf(foldName(channel))
    if (tail > 0 && tail + channel.length === title.length && /[-–—|]\s*$/.test(title.slice(0, tail)))
      title = title.slice(0, tail)
  }
  const cleaned = title.replace(EDGE_MARKS, "").trim()
  return cleaned || video.title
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

/** The first game a video shows one of these heroes in, or null when it lists none of theirs. */
export const gameOfHero = (video: Pick<LibraryVideo, "games">, heroIds: readonly string[]) =>
  video.games.find((game) => game.heroId && heroIds.includes(game.heroId)) ?? null

/** A view count in short form, such as "1.2M views". */
export function compactViews(count: number | null | undefined, locale: string) {
  if (count == null) return null
  const number = new Intl.NumberFormat(locale, {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(count)
  return localeText(locale)(`${number} lượt xem`, `${number} views`)
}

const AGO_STEPS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 86_400],
  ["month", 30 * 86_400],
  ["week", 7 * 86_400],
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
]

/** How long ago a video went up, as YouTube says it, such as "2 weeks ago". A day without its hour is never told in hours. */
export function publishedAgo(publishedAt: string, locale: string, now = Date.now()) {
  const seconds = Math.max(0, (now - Date.parse(publishedAt)) / 1000)
  const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" })
  if (seconds < 86_400 && !publishedAt.includes("T")) return format.format(0, "day")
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
