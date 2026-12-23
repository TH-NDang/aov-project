import { changeSetKind } from "@aov/ui/lib/hero-history"
import { changesAbility } from "./ability-changes.ts"
import type { HeroHistoryEntry } from "./hero-api"
import { patchDay } from "./history-days.ts"
import type { PatchChangeRow } from "./updates-api"
import type { HeroChangeItem } from "./wiki-change-format"

/**
 * What changed a hero so much that an older video no longer shows it right. A new look is one only for the videos of a
 * skin's effects: the hero plays as before.
 */
export type HeroTurnKind = "REWORK" | "ABILITY" | "RENAMED" | "REPLACED" | "NEW_LOOK"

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

type HistoryMark = Pick<HeroHistoryEntry, "kind" | "happenedOn" | "datePrecision"> & {
  images?: readonly { skinKey?: string | null }[]
}

const NEW_ABILITIES = new Set<HeroTurnKind>(["RENAMED", "REPLACED"])

/** Every dated turn of the hero up to the day `until`: from the patch notes, and the marks an editor wrote. */
function heroTurns(
  rows: readonly PatchChangeRow[],
  entries: readonly HistoryMark[],
  patches: readonly { id: string; regionalDate?: string | null }[],
  until: string | null | undefined,
  counts: (mark: HistoryMark) => boolean,
) {
  const turns: HeroTurn[] = []
  for (const row of rows) {
    const kind = patchTurn(row)
    if (!kind) continue
    const patch = patches.find((item) => item.id === row.patchVariantId)
    const date = patchDay(patch, row.patch?.code)
    if (date) turns.push({ kind, date, precision: "DAY" })
  }
  for (const mark of entries)
    if (mark.happenedOn && counts(mark))
      turns.push({
        kind: mark.kind as HeroTurnKind,
        date: mark.happenedOn,
        precision: mark.datePrecision ?? "DAY",
      })
  return turns.filter((turn) => !until || turn.date <= until)
}

const latest = (turns: readonly HeroTurn[]) =>
  turns.reduce<HeroTurn | null>((last, turn) => (last && last.date >= turn.date ? last : turn), null)

/**
 * The last time the hero turned into what it is now, or was on the day `until` of an older version being read: a patch
 * that changed its abilities, or a new name or a replaced hero an editor dated, which came with new abilities. Null when
 * nothing of the kind is on record.
 */
export function lastTurn(
  rows: readonly PatchChangeRow[],
  entries: readonly HistoryMark[],
  patches: readonly { id: string; regionalDate?: string | null }[],
  until?: string | null,
): HeroTurn | null {
  return latest(heroTurns(rows, entries, patches, until, (mark) => NEW_ABILITIES.has(mark.kind as HeroTurnKind)))
}

/**
 * The last time the effects of a hero's skin may have come to look different: abilities made anew, or a new look. An
 * ability that only works in another way keeps its effects, so it does not count here. An old picture names the skin it
 * was of and says nothing of the others; a new look that names no skin is the hero's own and counts for all of them.
 */
export function lastEffectTurn(
  skinKey: string,
  rows: readonly PatchChangeRow[],
  entries: readonly HistoryMark[],
  patches: readonly { id: string; regionalDate?: string | null }[],
  until?: string | null,
): HeroTurn | null {
  const redrawn = (mark: HistoryMark) => {
    const skins = (mark.images ?? []).map((image) => image.skinKey).filter(Boolean)
    return mark.kind === "NEW_LOOK" && (!skins.length || skins.includes(skinKey))
  }
  const turns = heroTurns(
    rows,
    entries,
    patches,
    until,
    (mark) => NEW_ABILITIES.has(mark.kind as HeroTurnKind) || redrawn(mark),
  )
  return latest(turns.filter((turn) => turn.kind !== "ABILITY"))
}

/** The channels show a hero's new version some days before the patch that brings it. */
const LEAD_DAYS = 14

/** Whether a video that went up on this day shows the hero as it was before the turn. */
export function beforeTurn(day: string | null | undefined, turn: HeroTurn | null, leadDays = LEAD_DAYS) {
  return !!day && !!turn && Date.parse(day.slice(0, 10)) < Date.parse(turn.date) - leadDays * 86_400_000
}
