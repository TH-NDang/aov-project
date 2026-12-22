import { changeSetKind } from "@aov/ui/lib/hero-history"
import type { HeroHistoryEntry } from "./hero-api"
import { patchDay } from "./history-days.ts"
import type { PatchChangeRow } from "./updates-api"

/** What changed a hero so much that an older video shows abilities, a name or a look it no longer has. */
const TURNS = ["REWORK", "RENAMED", "REPLACED", "NEW_LOOK"] as const
export type HeroTurnKind = (typeof TURNS)[number]

export interface HeroTurn {
  kind: HeroTurnKind
  /** yyyy-mm-dd; the first day of the month or year when only that is known. */
  date: string
  precision: "DAY" | "MONTH" | "YEAR"
}

/**
 * A patch reworks a hero when its notes say so of the whole change or of one of its lines. Changed numbers (a buff, a
 * nerf) leave the abilities working as they did, so they do not count.
 */
function reworks(row: {
  introducesHero?: boolean
  overallKind?: string | null
  changes?: { changeKind?: string | null }[]
}) {
  if (row.introducesHero) return false
  return changeSetKind(row) === "REWORK" || !!row.changes?.some((change) => change.changeKind === "REWORK")
}

const isTurn = (kind: string): kind is HeroTurnKind => (TURNS as readonly string[]).includes(kind)

/**
 * The last time the hero turned into what it is now, or was on the day `until` of an older version being read: a rework
 * from the patch notes, or a new name, a replaced hero or a new look an editor dated. Null when nothing of the kind is
 * on record; a look without a date cannot tell which videos came before it.
 */
export function lastTurn(
  rows: readonly PatchChangeRow[],
  entries: readonly Pick<HeroHistoryEntry, "kind" | "happenedOn" | "datePrecision">[],
  patches: readonly { id: string; regionalDate?: string | null }[],
  until?: string | null,
): HeroTurn | null {
  const turns: HeroTurn[] = []
  for (const row of rows) {
    if (!reworks(row)) continue
    const patch = patches.find((item) => item.id === row.patchVariantId)
    const date = patchDay(patch, row.patch?.code)
    if (date) turns.push({ kind: "REWORK", date, precision: "DAY" })
  }
  for (const { kind, happenedOn, datePrecision } of entries)
    if (happenedOn && isTurn(kind)) turns.push({ kind, date: happenedOn, precision: datePrecision ?? "DAY" })
  return turns
    .filter((turn) => !until || turn.date <= until)
    .reduce<HeroTurn | null>((last, turn) => (last && last.date >= turn.date ? last : turn), null)
}

/** The channels show a hero's new version some days before the patch that brings it. */
const LEAD_DAYS = 14

/** Whether a video that went up on this day shows the hero as it was before the turn. */
export function beforeTurn(day: string | null | undefined, turn: HeroTurn | null, leadDays = LEAD_DAYS) {
  return !!day && !!turn && Date.parse(day.slice(0, 10)) < Date.parse(turn.date) - leadDays * 86_400_000
}
