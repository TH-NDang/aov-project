import { changeSetKind } from "@aov/ui/lib/hero-history"
import { changesAbility } from "./ability-changes.ts"
import type { HeroHistoryEntry } from "./hero-api"
import { patchDay } from "./history-days.ts"
import type { PatchChangeRow } from "./updates-api"
import type { HeroChangeItem } from "./wiki-change-format"

/**
 * What changed a hero so much that an older video shows abilities it no longer has. A new look alone is none: the hero
 * plays as before.
 */
export type HeroTurnKind = "REWORK" | "ABILITY" | "RENAMED" | "REPLACED"

export interface HeroTurn {
  kind: HeroTurnKind
  /** yyyy-mm-dd; the first day of the month or year when only that is known. */
  date: string
  precision: "DAY" | "MONTH" | "YEAR"
}

/**
 * What a patch did to the hero's abilities: made them anew, or changed how one works. Changed figures alone (damage, a
 * cooldown) leave a video right about what each ability does, so they do not count.
 */
function patchTurn(row: {
  introducesHero?: boolean
  overallKind?: string | null
  changes?: Partial<HeroChangeItem>[]
}): HeroTurnKind | null {
  if (row.introducesHero) return null
  if (changeSetKind(row) === "REWORK" || row.changes?.some((change) => change.changeKind === "REWORK")) return "REWORK"
  return row.changes?.some(changesAbility) ? "ABILITY" : null
}

/**
 * The last time the hero turned into what it is now, or was on the day `until` of an older version being read: a patch
 * that changed its abilities, or a new name or a replaced hero an editor dated, which came with new abilities. Null when
 * nothing of the kind is on record.
 */
export function lastTurn(
  rows: readonly PatchChangeRow[],
  entries: readonly Pick<HeroHistoryEntry, "kind" | "happenedOn" | "datePrecision">[],
  patches: readonly { id: string; regionalDate?: string | null }[],
  until?: string | null,
): HeroTurn | null {
  const turns: HeroTurn[] = []
  for (const row of rows) {
    const kind = patchTurn(row)
    if (!kind) continue
    const patch = patches.find((item) => item.id === row.patchVariantId)
    const date = patchDay(patch, row.patch?.code)
    if (date) turns.push({ kind, date, precision: "DAY" })
  }
  for (const { kind, happenedOn, datePrecision } of entries)
    if (happenedOn && (kind === "RENAMED" || kind === "REPLACED"))
      turns.push({ kind, date: happenedOn, precision: datePrecision ?? "DAY" })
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
