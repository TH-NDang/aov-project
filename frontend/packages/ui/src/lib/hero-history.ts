/**
 * What a stop on a hero's timeline tells (ADR-044). Releases and reworks are read from the recorded patch changes; the
 * hero it replaced, a former name, an old look and other moments are written by editors.
 */
export type HeroHistoryKind = "RELEASE" | "REWORK" | "REPLACED" | "RENAMED" | "NEW_LOOK" | "MOMENT"

/** Each kind's name in Vietnamese and English, as the timeline heads its cards. */
export const HERO_HISTORY_KINDS: Record<HeroHistoryKind, [string, string]> = {
  RELEASE: ["Ra mắt", "Release"],
  REWORK: ["Làm lại", "Rework"],
  REPLACED: ["Thay tướng cũ", "Replaced"],
  RENAMED: ["Đổi tên", "Renamed"],
  NEW_LOOK: ["Ngoại hình mới", "New look"],
  MOMENT: ["Dấu ấn", "Moment"],
}

/** The colour a kind is drawn in: its node, the edge of its card and its name. */
export const HERO_HISTORY_TONES: Record<HeroHistoryKind, string> = {
  RELEASE: "var(--aov-accent)",
  REWORK: "var(--aov-warning)",
  REPLACED: "var(--aov-info)",
  RENAMED: "var(--aov-info)",
  NEW_LOOK: "var(--aov-game-gold)",
  MOMENT: "var(--aov-text-soft)",
}

/** A hero's arrival fills its node; the other kinds leave it hollow. */
export const heroHistoryFilled = (kind: HeroHistoryKind) => kind === "RELEASE" || kind === "REPLACED"

/** One label for a whole change set: its own kind, the kind all its changes share, or a general adjustment. */
export function changeSetKind(row: { overallKind?: string | null; changes?: { changeKind?: string | null }[] }) {
  if (row.overallKind) return row.overallKind
  const kinds = new Set((row.changes ?? []).map((change) => change.changeKind).filter(Boolean))
  return kinds.size === 1 ? [...kinds][0] : kinds.size ? "ADJUSTMENT" : null
}

/** The stop a recorded patch change makes on the timeline: the hero's release or a rework; null for any other change. */
export function recordedHistoryKind(row: {
  introducesHero?: boolean
  overallKind?: string | null
  changes?: { changeKind?: string | null }[]
}): "RELEASE" | "REWORK" | null {
  const kind = changeSetKind(row)
  if (row.introducesHero || kind === "RELEASE") return "RELEASE"
  return kind === "REWORK" ? "REWORK" : null
}

interface HistoryStop {
  kind: HeroHistoryKind
  /** yyyy-mm-dd, or null when no day is known. */
  date: string | null
  patchVariantId?: string | null
}

/**
 * The hero's story, oldest first, a stop without a day last. An editor's moment on the same patch as a recorded one
 * tells it with more and takes its place, and a written release or replacement stands in for the recorded release.
 */
export function mergeHeroHistory<T extends HistoryStop>(recorded: readonly T[], written: readonly T[]): T[] {
  const told = new Set(written.flatMap((stop) => (stop.patchVariantId ? [stop.patchVariantId] : [])))
  const hasRelease = written.some((stop) => heroHistoryFilled(stop.kind))
  const kept = recorded.filter(
    (stop) => !(stop.patchVariantId && told.has(stop.patchVariantId)) && !(stop.kind === "RELEASE" && hasRelease),
  )
  return [...kept, ...written].sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"))
}

/** Wide art keeps its shape in a moment's strip of pictures; icons and heads stay square. */
export function heroHistoryImageShape(width: number | null | undefined, height: number | null | undefined) {
  const w = width || 1
  const h = height || 1
  return w / h > 1.25 ? "wide" : h / w > 1.25 ? "tall" : "square"
}
