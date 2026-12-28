import { creditHttpUrl, type MediaSourceInput } from "@aov/ui/lib/media-credit"
import { imageTypeLabel } from "@/lib/image-types"
import type { ImageFilter, LibraryImage, RecordedSource, TypeCount } from "../api/image-library-api"
import { needsNoCredit, ownerCandidate, sourceGap } from "./media-source-gaps"
import { placeOf, usageStates } from "./media-usage"

/** The kinds of image in the order of the filter, by the short name each has there. */
export const IMAGE_KINDS: readonly (readonly [type: string, label: string])[] = [
  ["HERO_HEAD", "Đại diện tướng"],
  ["HERO_PORTRAIT", "Chân dung"],
  ["HERO_SPLASH", "Ảnh nền"],
  ["HERO_SKIN_ART", "Trang phục"],
  ["SKIN_BADGE", "Bậc trang phục"],
  ["HERO_SKILL_ICON", "Kỹ năng"],
  ["ITEM_ICON", "Trang bị"],
  ["ENCHANTMENT_ICON", "Phù hiệu"],
  ["ARCANA_ICON", "Ngọc"],
  ["SPELL_ICON", "Phụ trợ"],
  ["GAME_MODE_ART", "Chế độ chơi"],
  ["MAP_ICON", "Bản đồ"],
  ["AUTO_CHESS_ICON", "Cờ Liên Quân"],
  ["TERM_CLIP", "Clip thuật ngữ"],
  ["SKILL_DEMO", "Video kỹ năng"],
  ["PATCH_ART", "Bản cập nhật"],
  ["CHIBI_STICKER", "Sticker"],
  ["USER_AVATAR", "Người dùng"],
  ["OTHER", "Khác"],
]

/** How the tiles of a kind are cut: icons stand in squares, faces upright and covers lie down. */
export const tileShape = (type: string) =>
  type === "HERO_PORTRAIT"
    ? "tall"
    : ["HERO_SPLASH", "PATCH_ART", "TERM_CLIP", "SKILL_DEMO"].includes(type)
      ? "wide"
      : "square"

const count = (counts: TypeCount | undefined, missing: boolean) =>
  counts ? (missing ? counts.needsCredit : counts.total) : 0

/** The kinds that hold an image, with how many; the open one stays although it ran empty. */
export function kindsWithImages(counts: Record<string, TypeCount>, missing: boolean, open: string) {
  return IMAGE_KINDS.map(([type, label]) => ({ type, label, count: count(counts[type], missing) })).filter(
    (kind) => kind.count || kind.type === open,
  )
}

export function imageTotals(counts: Record<string, TypeCount>, type: string) {
  const kinds = type ? [counts[type]] : Object.values(counts)
  return {
    all: kinds.reduce((sum, kind) => sum + count(kind, false), 0),
    missing: kinds.reduce((sum, kind) => sum + count(kind, true), 0),
  }
}

/** What an image is called: after what uses it, or by its kind. */
export function imageName({ usage, semanticType }: Pick<LibraryImage, "usage" | "semanticType">) {
  return usage?.place ? placeOf(usage.place).title : imageTypeLabel(semanticType)
}

/** The same in the width of a tile: the skin or skill alone, not after its hero. */
export function imageCaption(image: Pick<LibraryImage, "usage" | "semanticType">) {
  const { usage } = image
  if (usage?.state === "NONE") return "Không dùng"
  return usage?.place?.partName ?? usage?.place?.ownerName ?? imageName(image)
}

/** Whether an image waits for a source or an owner and can take one now. */
export const needsSource = (image: LibraryImage) =>
  image.state === "ACTIVE" &&
  !!image.currentVersionId &&
  !needsNoCredit(image.semanticType) &&
  sourceGap(image.sources ?? []) !== "none"

/** Where the image is already known to come from, when only its owner is missing. */
export const knownOrigin = (image: Pick<LibraryImage, "sources">) => ownerCandidate(image.sources ?? [])

/** What is being given to images: a source used before, or one being typed. */
export interface CreditDraft {
  used: RecordedSource | null
  typing: boolean
  typed: { ownerName: string; label: string; url: string; type: string }
}

export const EMPTY_CREDIT: CreditDraft = {
  used: null,
  typing: false,
  typed: { ownerName: "", label: "", url: "", type: "OTHER" },
}

/** The source to send, or what is still missing. `ownerOnly` when every image keeps the origin it names. */
export function creditOf(draft: CreditDraft, ownerOnly: boolean): { source: MediaSourceInput } | { problem: string } {
  if (!draft.typing)
    return draft.used
      ? { source: { type: draft.used.type, label: draft.used.label, ownerName: draft.used.ownerName } }
      : { problem: "Chọn một nguồn." }
  const [ownerName, label, url] = [draft.typed.ownerName, draft.typed.label, draft.typed.url].map((text) => text.trim())
  if (!ownerName) return { problem: "Điền chủ sở hữu." }
  // The images keep their own origins, so the one sent is only there because the server asks for it.
  if (ownerOnly) return { source: { type: draft.typed.type, label: label || ownerName, ownerName } }
  if (!label) return { problem: "Điền nơi lấy ảnh." }
  if (url && !creditHttpUrl(url)) return { problem: "Liên kết phải bắt đầu bằng http:// hoặc https://." }
  return { source: { type: draft.typed.type, label, ownerName, url: url || null } }
}

/** The image to work on after some were dealt with: the next one down the list, else the nearest above. */
export function nextImage(images: readonly LibraryImage[], done: ReadonlySet<string>) {
  const last = images.reduce((at, image, index) => (done.has(image.id) ? index : at), -1)
  const open = (image: LibraryImage) => !done.has(image.id) && needsSource(image)
  return images.slice(last + 1).find(open) ?? images.slice(0, Math.max(last, 0)).reverse().find(open)
}

/** What the address asks for; `opensMissing` decides where it says nothing about sources. */
export function readImageFilter(params: URLSearchParams, opensMissing: boolean): ImageFilter {
  const needs = params.get("needsCredit")
  const usage = usageStates.find((state) => state === params.get("usage"))
  return {
    type: params.get("type") ?? "",
    missing: needs === null ? opensMissing : needs === "true",
    usage: usage ?? "",
    q: params.get("q")?.trim() ?? "",
  }
}

/** The address with some of its parts changed; an empty one is left out. */
export function imageLink(params: URLSearchParams, patch: Record<string, string>) {
  const next = new URLSearchParams(params)
  for (const [key, value] of Object.entries(patch))
    if (value) next.set(key, value)
    else next.delete(key)
  return next
}
