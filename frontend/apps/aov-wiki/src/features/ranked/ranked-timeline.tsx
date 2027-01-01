import type { HeroRankingSnapshot } from "@aov/ui/lib/hero-ranking"
import { dayKeyInZone } from "@aov/ui/lib/time-zone"
import type { CSSProperties } from "react"
import { useWikiText } from "../../context/wiki-context"
import { boardTimeline } from "../../lib/board-timeline"
import { boardWeek, captureSpan, weekLabel, weeksTogether } from "../../lib/board-week"
import { fittingLabels } from "../../lib/chart-scale"
import { patchDayLabel } from "../../lib/patch-day-label"
import type { RankingPatch } from "../../lib/ranking-series"
import { useElementWidth } from "../../lib/use-element-width"
import "./ranked-timeline.css"

const HOME = "Asia/Ho_Chi_Minh"
/** The room one patch's label takes, and today's at the end of the line, in pixels. */
const PATCH_ROOM = { long: 74, short: 44 }
const TODAY_ROOM = 60
/** The room the earlier week's label takes: boards a few days apart share days, so the later label steps aside. */
const BEFORE_ROOM = 104
/** Past this part of the line a label stands on the left of what it names. */
const LATE = 0.6

const dayOf = (snapshot: HeroRankingSnapshot) => dayKeyInZone(snapshot.capturedAt, snapshot.sourceTimeZone ?? HOME)
const place = ({ at, length }: { at: number; length?: number }): CSSProperties => ({
  left: `${at * 100}%`,
  // Two weeks in a row stay two.
  width: length && `calc(${length * 100}% - 2px)`,
})

/**
 * When the page's figures are from, drawn: the week whose matches they sum up on a line of days, the patches before it,
 * what it is compared with and today. Several boards together show the days they cover between them.
 */
export function RankedTimeline({
  boards,
  before,
  patches,
}: {
  boards: readonly HeroRankingSnapshot[]
  before?: HeroRankingSnapshot
  patches: readonly RankingPatch[]
}) {
  const text = useWikiText()
  const [frame, width] = useElementWidth<HTMLDivElement>()
  const newest = boards.reduce((latest, board) => (board.capturedAt > latest.capturedAt ? board : latest))
  const week = weeksTogether(boards.map(boardWeek))
  const shownDays = week ?? { from: dayOf(newest), to: dayOf(newest) }
  const beforeDays = before && (boardWeek(before) ?? { from: dayOf(before), to: dayOf(before) })
  const line = boardTimeline({
    shown: shownDays,
    before: beforeDays,
    patches: patches.map((patch) => patch.day),
    today: dayKeyInZone(new Date(), newest.sourceTimeZone ?? HOME),
  })
  const shown = week ? weekLabel(week, true) : captureSpan(newest, true)
  const days = patches.map((patch) => patchDayLabel(patch.day, patch.timeZone))
  const version = (day: string) => text(`Bản ${day}`, `Version ${day}`)

  // The word "version" is left out where the patches stand too close for it, then the labels that still do not fit.
  const places = line.patches.map((at) => ({ x: at * width }))
  const long = fittingLabels(places, PATCH_ROOM.long).size === places.length
  const labelled = fittingLabels(places, long ? PATCH_ROOM.long : PATCH_ROOM.short)
  const last = line.patches.at(-1) ?? 0
  const lastEnd = last * width + (long ? PATCH_ROOM.long : PATCH_ROOM.short)
  const late = line.shown.at > LATE
  const aside = line.before && !late ? Math.max(0, BEFORE_ROOM - (line.shown.at - line.before.at) * width) : 0
  const today = line.hasToday && lastEnd < width - TODAY_ROOM

  return (
    <div
      ref={frame}
      className="wiki-ranked-timeline"
      role="img"
      aria-label={[
        text(`Số liệu các trận ${shown}`, `Figures of the matches of ${shown}`),
        before && text(`so với ${captureSpan(before, true)}`, `against ${captureSpan(before, true)}`),
        days.length && text(`sau bản ${days.join(", ")}`, `after version ${days.join(", ")}`),
      ]
        .filter(Boolean)
        .join(", ")}
    >
      {line.patches.map((at, index) => (
        <span key={patches[index]!.code} className="wiki-ranked-timeline-patch" style={place({ at })}>
          {labelled.has(index) && (
            <span data-late={at * width > width - PATCH_ROOM.long || undefined}>
              {long ? version(days[index]!) : days[index]}
            </span>
          )}
        </span>
      ))}
      {before && beforeDays && line.before && (
        <span className="wiki-ranked-timeline-week" data-before="" style={place(line.before)}>
          <span>
            <b>{captureSpan(before, beforeDays.to.slice(0, 4) !== shownDays.from.slice(0, 4))}</b>
            {text("Mốc so sánh", "Compared with")}
          </span>
        </span>
      )}
      <span className="wiki-ranked-timeline-week" style={place(line.shown)}>
        <span data-late={late || undefined} style={aside ? { left: aside } : undefined}>
          <b>{shown}</b>
          {boards.length > 1
            ? text("Số liệu 7 ngày của mỗi nơi", "7 days of figures from each")
            : week
              ? text("Số liệu 7 ngày đang xem", "The 7 days shown")
              : text("Số liệu đang xem", "The figures shown")}
        </span>
      </span>
      {today && <span className="wiki-ranked-timeline-today">{text("Hôm nay", "Today")}</span>}
    </div>
  )
}
