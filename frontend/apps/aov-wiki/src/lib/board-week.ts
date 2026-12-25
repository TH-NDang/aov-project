import type { HeroRankingSnapshot } from "@aov/ui/lib/hero-ranking"
import { patchDayLabel } from "./patch-day-label.ts"

/** The first and the last day whose matches a board sums up, both counted in. */
export interface BoardWeek {
  from: string
  to: string
}

const NOTED_DAY = /(\d{2})\/(\d{2})\/(\d{4})/g

/**
 * The days a capture's board sums up, as they were noted when it was read. Nothing for an early capture that kept only
 * the moment of its pictures: the game renews the board some days late, so its days cannot be told from that.
 */
export function boardWeek(snapshot: Pick<HeroRankingSnapshot, "periodLabel">): BoardWeek | null {
  const days = [...(snapshot.periodLabel ?? "").matchAll(NOTED_DAY)]
  const [from, to] = days.map(([, day, month, year]) => `${year}-${month}-${day}`)
  return from && to && from <= to ? { from, to } : null
}

/** The days several boards cover together; nothing when one of them does not tell its own. */
export function weeksTogether(weeks: readonly (BoardWeek | null)[]): BoardWeek | null {
  if (!weeks.length || weeks.some((week) => !week)) return null
  return {
    from: weeks.map((week) => week!.from).sort()[0]!,
    to: weeks
      .map((week) => week!.to)
      .sort()
      .at(-1)!,
  }
}

/** The days in the shortest form that is still clear, such as 13–19/12 or 28/11–04/12, with the year when asked. */
export function weekLabel({ from, to }: BoardWeek, withYear = false) {
  const [fromYear, fromMonth, fromDay] = from.split("-")
  const [toYear, toMonth, toDay] = to.split("-")
  const end = `${toDay}/${toMonth}${withYear ? `/${toYear}` : ""}`
  if (withYear && fromYear !== toYear) return `${fromDay}/${fromMonth}/${fromYear}–${end}`
  return fromMonth === toMonth ? `${fromDay}–${end}` : `${fromDay}/${fromMonth}–${end}`
}

/** When a capture's figures are from: the days it sums up, or the day of its pictures when those are not known. */
export function captureSpan(
  snapshot: Pick<HeroRankingSnapshot, "periodLabel" | "capturedAt" | "sourceTimeZone">,
  withYear = false,
) {
  const week = boardWeek(snapshot)
  if (week) return weekLabel(week, withYear)
  const zone = snapshot.sourceTimeZone ?? "Asia/Ho_Chi_Minh"
  const day = patchDayLabel(snapshot.capturedAt, zone)
  return withYear ? `${day}/${patchDayLabel(snapshot.capturedAt, zone, "year")}` : day
}
