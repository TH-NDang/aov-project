import type { ReactNode } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { RadarChart, type RadarAxis, type RadarShape } from "../../../components/radar-chart"
import { Explained } from "../../../components/score-per-game"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import type { Told } from "../../../lib/score-words"
import { ChoiceMenu, type MenuChoice } from "./choice-menu"
import "./peer-table.css"

/** One figure of a line: as written, what it means, and the place it gives among those compared. */
export type PeerFigure = { value: string; told?: Told | null; place?: string | null }
/** A line of the table: a figure of the one in view beside that of the one they are set against. */
export type PeerRow = {
  key: string
  name: string
  /** What the figure is out of, under its name. */
  unit?: string | null
  own: PeerFigure
  other: PeerFigure
  /** Which of the two has the better place, where one has. */
  better?: "own" | "other" | null
  /** Stands over the others, as a score made of them. */
  lead?: boolean
}

function Figure({ figure: { value, told = null, place }, better }: { figure: PeerFigure; better: boolean }) {
  return (
    <td data-better={better || undefined}>
      <b>
        <Explained told={told}>{value}</Explained>
      </b>
      {place && <small>{place}</small>}
    </td>
  )
}

/**
 * One player or team set against the others of their kind: the chart of their places, and beside it every figure with
 * its place, next to the middle of the field or to one of the others, whom the reader picks from the head of the column.
 */
export function PeerTable({
  axes,
  shape,
  other,
  chart,
  name,
  rows,
  pick,
  children,
}: {
  axes: RadarAxis[]
  shape: RadarShape
  /** The shape of the one picked; none while the middle is, which the chart draws as its ring. */
  other: RadarShape | null
  /** The chart in words. */
  chart: string
  /** Who the page is about. */
  name: string
  rows: PeerRow[]
  /** Those there are to compare with, the middle of the field first under no key. */
  pick: {
    title: string
    value: string | null
    name: string
    choices: MenuChoice<string | null>[]
    onChoose: (key: string | null) => void
  }
  /** What the figures come down to, under them. */
  children?: ReactNode
}) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  return (
    <div className="tn-peers">
      <RadarChart axes={axes} shape={shape} other={other} size={compact ? "medium" : "large"} label={chart} />
      <div className="tn-peers-side">
        <table className="tn-peers-table">
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">{text("Số liệu", "Figure")}</span>
              </th>
              <th scope="col">
                <span className="tn-peers-who" data-kind="own">
                  {name}
                </span>
              </th>
              <th scope="col">
                <ChoiceMenu title={pick.title} value={pick.value} choices={pick.choices} onChoose={pick.onChoose}>
                  <button
                    type="button"
                    className="tn-peers-who"
                    data-kind={pick.value ? "other" : "middle"}
                    aria-label={`${pick.title}: ${pick.name}`}
                  >
                    <span>{pick.name}</span>
                    <StreamIcon name="chevronDown" size={14} />
                  </button>
                </ChoiceMenu>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ key, name: called, unit, own, other: beside, better, lead }) => (
              <tr key={key} data-lead={lead || undefined}>
                <th scope="row">
                  {called}
                  {unit && <small>{unit}</small>}
                </th>
                <Figure figure={own} better={better === "own"} />
                <Figure figure={beside} better={better === "other"} />
              </tr>
            ))}
          </tbody>
        </table>
        {children}
      </div>
    </div>
  )
}
