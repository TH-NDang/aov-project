import { localeText } from "./locale-text.ts"

/**
 * How a patch change is named, ordered and coloured, shared so the Wiki and Admin read a patch the same way. The game
 * groups changes by what they do to a hero or an item; every kind not listed reads as an update. `NEW_FORM` is never
 * stored: it is how a list names the release of a hero's later form (ADR-024, `formLaunchKind`).
 */
export const CHANGE_KIND_NAMES: Record<string, readonly [string, string]> = {
  ADDED: ["Mới", "New"],
  REMOVED: ["Đã gỡ", "Removed"],
  BUFF: ["Tăng sức mạnh", "Buff"],
  NERF: ["Giảm sức mạnh", "Nerf"],
  REWORK: ["Làm lại", "Rework"],
  FIX: ["Sửa lỗi", "Fix"],
  RELEASE: ["Ra mắt", "New hero"],
  NEW_FORM: ["Dạng mới", "New form"],
  ADJUSTMENT: ["Điều chỉnh", "Adjustment"],
  BALANCE: ["Cân bằng", "Balance"],
  UPDATED: ["Cập nhật", "Updated"],
}

/** The order readers look for: what is new, what was remade, what got stronger, what got weaker, then the rest. */
export const CHANGE_KIND_ORDER = [
  "RELEASE",
  "NEW_FORM",
  "ADDED",
  "REWORK",
  "BUFF",
  "NERF",
  "ADJUSTMENT",
  "BALANCE",
  "FIX",
  "UPDATED",
  "REMOVED",
] as const

/** A kind's place in that order; unknown kinds come last. */
export const changeKindRank = (kind: string) => (CHANGE_KIND_ORDER as readonly string[]).indexOf(kind) + 1 || 99

export type ChangeKindTone = "new" | "rework" | "up" | "down" | "adjust"

const TONES: Record<string, ChangeKindTone> = {
  RELEASE: "new",
  NEW_FORM: "new",
  ADDED: "new",
  REWORK: "rework",
  BUFF: "up",
  NERF: "down",
}

/** The colour a kind of change is read by; every other kind reads as an adjustment. */
export const changeKindTone = (kind: string): ChangeKindTone => TONES[kind] ?? "adjust"

/** A kind's name in the reader's language. */
export const changeKindLabel = (kind: string, locale: string) =>
  localeText(locale)(...(CHANGE_KIND_NAMES[kind] ?? CHANGE_KIND_NAMES.UPDATED!))

/** The kinds a list of changes holds, in reading order, each with how many entries carry it. */
export function countChangeKinds(kinds: readonly (string | null | undefined)[]) {
  const counts = new Map<string, number>()
  for (const kind of kinds) if (kind) counts.set(kind, (counts.get(kind) ?? 0) + 1)
  return [...counts]
    .sort(([a], [b]) => changeKindRank(a) - changeKindRank(b) || a.localeCompare(b))
    .map(([kind, count]) => ({ kind, count }))
}
