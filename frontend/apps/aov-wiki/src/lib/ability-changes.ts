import type { HeroChangeItem } from "./wiki-change-format"

/** Lines about the hero's base stats or lane, which say nothing of an ability. */
const NOT_ABILITIES = /^(?:chỉ số cơ bản|vị trí)/iu

/** Kinds that change how the hero plays. A repaired bug or a new indicator leaves the ability what it was. */
const PLAY_KINDS = ["BUFF", "NERF", "ADJUSTMENT", "REWORK"]

const word = (words: string) => new RegExp(`(?<!\\p{L})(?:${words})(?!\\p{L})`, "iu")

/** How the patch notes tell of an effect that is new, gone, or comes about in another way. */
// vi-only: matches the words of the notes themselves, written in Vietnamese
const EFFECT = word("bỏ|mới|thêm(?! \\d)|không|thay|đổi|có thể|dùng|khi|nếu|chuyển|bị|chỉ|nhận|cơ chế|hiệu ứng|trúng")
/** How they tell of a figure that went up or down. */
// vi-only: matches the words of the notes themselves, written in Vietnamese
const FIGURE = new RegExp(`→|: ?\\d|${word("tăng|giảm|rút ngắn|chậm lại|cố định").source}`, "iu")

/** One figure for another with its unit ("35% → 40%", "1.2 → 1.4 công vật lý"), whatever the words around it say. */
const MOVED_FIGURE = /\d[\d.,/–%]*\s*(?:\p{L}+\s*){0,3}→\s*[+−-]?\d/u

/**
 * Whether a line of the patch notes changes how an ability works, not only its figures: an older video then shows the
 * ability doing something else. Changed figures have a line type of their own, but some are written out as text ("range
 * 7m → 6.75m"); those are told apart by their wording, which is Vietnamese in every market and language.
 */
export function changesAbility(change: Partial<HeroChangeItem>) {
  if (change.type !== "HERO_MECHANIC_CHANGE" || !PLAY_KINDS.includes(change.changeKind ?? "")) return false
  if (NOT_ABILITIES.test(change.mechanicKey?.trim() ?? "")) return false
  const text = (change.description ?? "").replace(/\([^)]*\)/g, "")
  // A decimal point is no end of a clause: only a mark with a space or nothing after it is.
  const clauses = text.split(/[.;,](?=\s|$)/).filter((clause) => clause.trim())
  const told = clauses.filter((clause) => !MOVED_FIGURE.test(clause))
  if (told.some((clause) => EFFECT.test(clause))) return true
  return told.length > 0 && told.length === clauses.length && !FIGURE.test(text)
}
