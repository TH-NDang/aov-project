import { wordsIn } from "@aov/ui/lib/locale-text"
export {
  videoPlayback,
  videoProviderName as providerName,
  videoThumbnail,
  videoWatchUrl,
} from "@aov/ui/lib/video-playback"

export type VideoSubjectKind = "HERO" | "SKIN" | "ITEM" | "ENCHANTMENT" | "ARCANA" | "SPELL" | "PATCH" | "GAME_MODE"
export type VideoPurpose =
  | "INTRO"
  | "GUIDE_BASIC"
  | "GUIDE_ADVANCED"
  | "SKILL_DEMO"
  | "SKIN_SHOWCASE"
  | "SKIN_TRAILER"
  | "LORE"
  | "PATCH_CHANGE"
  | "PATCH_PREVIEW"
  | "PATCH_OVERVIEW"
  | "PATCH_REVIEW"
  | "OTHER"

export interface PublicVideo {
  id: string
  subjectKind: VideoSubjectKind
  subjectId: string
  subjectKey: string | null
  purpose: VideoPurpose
  title: string
  note: string | null
  url: string
  provider: "YOUTUBE" | "FACEBOOK" | "TIKTOK" | "TWITCH" | "OTHER"
  providerVideoId: string | null
  startSeconds: number
  durationSeconds: number | null
  channelName: string | null
  publishedOn: string | null
  /** When the video went up; older rows only have the day. */
  publishedAt?: string | null
  /** BCP 47 tag of the language spoken in the video. */
  locale?: string | null
  patchVariantId: string | null
}

const PURPOSE_TEXT: Record<VideoPurpose, readonly [string, string]> = {
  INTRO: ["Giới thiệu", "Introduction"],
  GUIDE_BASIC: ["Cách chơi cơ bản", "Basics"],
  GUIDE_ADVANCED: ["Combo & nâng cao", "Combos & advanced"],
  SKILL_DEMO: ["Minh họa kỹ năng", "Ability demo"],
  SKIN_SHOWCASE: ["Hiệu ứng", "Effects"],
  SKIN_TRAILER: ["Trailer", "Trailer"],
  LORE: ["Cốt truyện", "Lore"],
  PATCH_CHANGE: ["Thay đổi theo bản", "Patch changes"],
  PATCH_PREVIEW: ["Xem trước", "Preview"],
  PATCH_OVERVIEW: ["Tổng hợp", "Overview"],
  PATCH_REVIEW: ["Trải nghiệm", "Hands-on"],
  OTHER: ["Khác", "Other"],
}

export function purposeLabel(purpose: VideoPurpose, locale: string) {
  return wordsIn(locale, PURPOSE_TEXT[purpose])
}

export function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = String(Math.floor(seconds % 60)).padStart(2, "0")
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`
}

/**
 * A video tagged with a patch applies from that patch on, so an older version hides it. A patch missing from the reader's
 * timeline is either unpublished or from another market, and hides the video too.
 */
export function videosAtVersion<T extends Pick<PublicVideo, "patchVariantId">>(
  videos: readonly T[],
  timeline: readonly { id: string }[],
  selectedId: string | null | undefined,
) {
  const position = new Map(timeline.map((patch, index) => [patch.id, index]))
  const selected = selectedId ? position.get(selectedId) : undefined
  return videos.filter((video) => {
    if (!video.patchVariantId) return true
    const from = position.get(video.patchVariantId)
    return from !== undefined && (selected === undefined || from <= selected)
  })
}

/**
 * Splits a hero's videos by where the page shows them: skill demos in one strip under the abilities, the rest in the
 * video section. Skin videos belong to the skin viewer.
 */
export function splitHeroVideos<T extends Pick<PublicVideo, "subjectKind" | "purpose">>(videos: readonly T[]) {
  const general: T[] = []
  const skills: T[] = []
  for (const video of videos) {
    if (video.subjectKind !== "HERO") continue
    if (video.purpose === "SKILL_DEMO") skills.push(video)
    else general.push(video)
  }
  return { general, skills, loreCount: general.filter((video) => video.purpose === "LORE").length }
}

/** How a reader usually looks for a video: how to play first, background later. */
const PURPOSE_ORDER: readonly VideoPurpose[] = [
  "GUIDE_BASIC",
  "GUIDE_ADVANCED",
  "SKILL_DEMO",
  "PATCH_CHANGE",
  "INTRO",
  "SKIN_SHOWCASE",
  "SKIN_TRAILER",
  "LORE",
  "OTHER",
]

/** A game mode is met by its introduction first, then by how it plays. */
export const INTRO_FIRST: readonly VideoPurpose[] = ["INTRO", ...PURPOSE_ORDER.filter((purpose) => purpose !== "INTRO")]

/** The videos on either side of one in a list. */
export function neighbours<T extends { id: string }>(playlist: readonly T[], id: string | null | undefined) {
  const index = playlist.findIndex((video) => video.id === id)
  return {
    index,
    previous: index > 0 ? playlist[index - 1] : null,
    next: index >= 0 && index < playlist.length - 1 ? playlist[index + 1] : null,
  }
}

/**
 * Gathers a playlist by kind: kinds in the order they first appear, each kind's videos in their own order. The theater
 * plays them in this order, so the list it shows under kind headings is also the order of its steps.
 */
export function kindGroups<T>(playlist: readonly T[], kind: (video: T) => string) {
  const groups = new Map<string, T[]>()
  for (const video of playlist) {
    const name = kind(video)
    const group = groups.get(name)
    if (group) group.push(video)
    else groups.set(name, [video])
  }
  return [...groups].map(([name, videos]) => ({ kind: name, videos }))
}

/** A part of a video the theater offers to jump to, such as one game of a match. */
export interface VideoPart {
  seconds: number
  name: string
  /** A small round picture of what the part is about. */
  face: string | null
}

/** Which of a video's parts, in order, plays at a moment: the last one begun, or -1 before the first. */
export const partAt = (parts: readonly VideoPart[], seconds: number) =>
  parts.filter((part) => part.seconds <= seconds).length - 1

/** A message the YouTube player posts to the page, or null for anything else. */
function playerMessage(data: unknown) {
  if (typeof data !== "string") return null
  try {
    return JSON.parse(data) as { event?: unknown; info?: unknown } | null
  } catch {
    return null
  }
}

/** Whether a message of the YouTube player says the video has finished, which is its state 0. */
export function isVideoEndedMessage(data: unknown) {
  const message = playerMessage(data)
  if (message?.event === "onStateChange") return message.info === 0
  return message?.event === "infoDelivery" && (message.info as { playerState?: unknown } | null)?.playerState === 0
}

/** The moment of the video a message of the YouTube player reports, or null when it reports none. */
export function videoTimeMessage(data: unknown) {
  const message = playerMessage(data)
  if (message?.event !== "infoDelivery") return null
  const time = (message.info as { currentTime?: unknown } | null)?.currentTime
  return typeof time === "number" ? time : null
}

/** Purposes present, so filters only offer what would show something. */
export function purposesIn(videos: readonly Pick<PublicVideo, "purpose">[], order = PURPOSE_ORDER) {
  const present = new Set(videos.map((video) => video.purpose))
  return order.filter((purpose) => present.has(purpose))
}

/** Groups videos by purpose and keeps the editor's order within each group. */
export function byPurpose<T extends Pick<PublicVideo, "purpose">>(videos: readonly T[], order = PURPOSE_ORDER) {
  const rank = (video: T) => order.indexOf(video.purpose)
  return videos
    .map((video, index) => ({ video, index }))
    .sort((a, b) => rank(a.video) - rank(b.video) || a.index - b.index)
    .map(({ video }) => video)
}
