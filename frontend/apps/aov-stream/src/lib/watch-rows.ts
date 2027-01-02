import type { TimelineEvent } from "@aov/community-contracts"
import { kindOf, leadIn } from "./watch-story.ts"
import type { Chapter, MomentKind, MomentRow } from "./watch-types.ts"

/**
 * How many seconds before a moment a press plays from: a tower falls ten to thirty-five seconds after the fight that
 * took it.
 */
export const LEADS = {
  TURRET: 25,
  BASE: 25,
  DARK_SLAYER: 12,
  ABYSSAL_DRAGON: 12,
  BOSS: 12,
  OTHER: 12,
  KILL: 8,
  NOTE: 10,
  PAUSE: 6,
  END: 46,
} as const satisfies Record<MomentKind | "PAUSE" | "END", number>

export function leadOf(kind: MomentKind | "PAUSE"): number {
  return LEADS[kind]
}

/** Moments of one team this many seconds apart are one row. */
export const ROW_GAP = 25

/** The second of its game a row is known at: a fight once it has ended, anything else once it has happened. */
export const toldAt = (row: MomentRow) => row.fight?.to ?? row.from

/**
 * The moments of a game as rows, in the order they are known: what one team did in a row, and each fight with what it
 * took, played from just before it began. A note keeps a row of its own, even inside a fight.
 */
export function rowsOf(chapter: Chapter): MomentRow[] {
  const { fights } = chapter
  const rows: MomentRow[] = []
  for (const { at, second, team, kind, count, title } of chapter.moments) {
    if (kind !== "NOTE" && fights.some(({ from, to }) => at >= from && at <= to)) continue
    const row = rows.at(-1)
    const note = kind === "NOTE" || row?.taken[0].kind === "NOTE"
    const apart = !!row && fights.some(({ from }) => from > row.to && from < at)
    if (row && team && row.team === team && !note && !apart && at - row.to <= ROW_GAP) {
      row.to = at
      const same = row.taken.find((item) => item.kind === kind)
      if (same) same.count += count
      else row.taken.push({ kind, count })
      continue
    }
    rows.push({
      from: at,
      to: at,
      team,
      title: kind === "NOTE" ? title : null,
      taken: [{ kind, count }],
      second: second == null ? null : Math.max(chapter.zero ?? 0, second - leadOf(kind)),
    })
  }
  const told: MomentRow[] = fights.map((fight) => ({
    from: fight.from,
    to: fight.to,
    team: fight.team,
    title: null,
    taken: fight.taken.map(({ kind, count }) => ({ kind, count })),
    second: fight.second == null ? null : Math.max(chapter.zero ?? 0, leadIn(fight.second)),
    fight,
  }))
  // At the same second a fight is told first.
  return [...told, ...rows].sort((a, b) => toldAt(a) - toldAt(b))
}

/** The second of its game a moment is watched from. */
export const momentAt = (event: Pick<TimelineEvent, "kind" | "objective" | "atSeconds">) =>
  Math.max(0, event.atSeconds - leadOf(kindOf(event)))
