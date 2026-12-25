import { wordsIn } from "@aov/ui/lib/locale-text"
import type { LibraryCategory, LibraryVideo } from "@aov/ui/lib/video-library"
import { beforeTurn, type HeroTurn, type HeroTurnKind } from "../../lib/hero-turn.ts"
import { historyDay } from "../../lib/history-days.ts"
import type { PublicVideo, VideoPurpose } from "./video-model"

/** The name of the mark on a video that shows a hero as it no longer is. */
export const OUTDATED_NAME = ["Nội dung cũ", "Outdated"] as const

/** The videos that present a hero or teach its abilities. A match or a story stays what it was. */
const TEACHING_CATEGORIES = new Set<LibraryCategory>(["HERO", "GUIDE"])
const TEACHING_PURPOSES = new Set<VideoPurpose>([
  "INTRO",
  "GUIDE_BASIC",
  "GUIDE_ADVANCED",
  "SKILL_DEMO",
  "PATCH_CHANGE",
])

export const isOutdatedLibraryVideo = (video: Pick<LibraryVideo, "category" | "publishedAt">, turn: HeroTurn | null) =>
  TEACHING_CATEGORIES.has(video.category) && beforeTurn(video.publishedAt, turn)

/** A video tagged with a patch shows the hero from that patch on, whatever day it went up. */
export const isOutdatedWikiVideo = (
  video: Pick<PublicVideo, "purpose" | "publishedOn">,
  turn: HeroTurn | null,
  patchDay: string | null,
) =>
  TEACHING_PURPOSES.has(video.purpose) &&
  (patchDay ? beforeTurn(patchDay, turn, 0) : beforeTurn(video.publishedOn, turn))

/** A trailer or a story of the skin stays what it was; only the video of its effects shows the hero's abilities. */
export const isOutdatedSkinVideo = (
  video: Pick<PublicVideo, "purpose" | "publishedOn" | "publishedAt">,
  turn: HeroTurn | null,
  patchDay: string | null,
) =>
  video.purpose === "SKIN_SHOWCASE" &&
  (patchDay ? beforeTurn(patchDay, turn, 0) : beforeTurn(video.publishedOn ?? video.publishedAt, turn))

const REASONS: Record<HeroTurnKind, readonly [string, string]> = {
  REWORK: [
    "Đăng trước khi tướng được làm lại ({when}). Chiêu trong video có thể không còn đúng.",
    "Published before the hero's rework ({when}). The abilities shown may no longer be right.",
  ],
  ABILITY: [
    "Đăng trước bản cập nhật đổi chiêu của tướng ({when}). Chiêu trong video có thể không còn đúng.",
    "Published before an update changed the hero's abilities ({when}). The abilities shown may no longer be right.",
  ],
  RENAMED: [
    "Đăng trước khi tướng đổi tên ({when}). Tên và chiêu trong video có thể không còn đúng.",
    "Published before the hero was renamed ({when}). The name and abilities shown may no longer be right.",
  ],
  REPLACED: [
    "Đăng trước khi tướng này thay tướng cũ ({when}). Chiêu trong video có thể không còn đúng.",
    "Published before this hero replaced an older one ({when}). The abilities shown may no longer be right.",
  ],
  NEW_LOOK: [
    "Đăng trước khi tướng đổi ngoại hình ({when}). Hình ảnh trong video có thể không còn đúng.",
    "Published before the hero got a new look ({when}). What the video shows may no longer be right.",
  ],
}

const EFFECT_REASONS: Record<HeroTurnKind, readonly [string, string]> = {
  ...REASONS,
  REWORK: [
    "Đăng trước khi tướng được làm lại ({when}). Hiệu ứng chiêu trong video có thể không còn đúng.",
    "Published before the hero's rework ({when}). The effects shown may no longer be right.",
  ],
  RENAMED: [
    "Đăng trước khi tướng đổi tên và bộ chiêu ({when}). Hiệu ứng chiêu trong video có thể không còn đúng.",
    "Published before the hero got a new name and abilities ({when}). The effects shown may no longer be right.",
  ],
  REPLACED: [
    "Đăng trước khi tướng này thay tướng cũ ({when}). Hiệu ứng chiêu trong video có thể không còn đúng.",
    "Published before this hero replaced an older one ({when}). The effects shown may no longer be right.",
  ],
}

const tell = (reasons: typeof REASONS, { kind, date, precision }: HeroTurn, locale: string) =>
  wordsIn(locale, reasons[kind]).replace("{when}", historyDay(date, precision, locale))

/** Why a video from before this turn is old, with the day, month or year of the turn. */
export const outdatedReason = (turn: HeroTurn, locale: string) => tell(REASONS, turn, locale)

/** The same for a video of a skin's effects. */
export const outdatedEffectReason = (turn: HeroTurn, locale: string) => tell(EFFECT_REASONS, turn, locale)
