import { Fragment, useRef, type PointerEvent, type ReactNode } from "react"
import { Link } from "react-router"
import { Tip } from "../../../components/stream-tip"
import "./figure-table.css"

/** One figure of a table: large, the words under it that say what it counts, its tip and the games it opens. */
export type Figure = {
  main: ReactNode
  under?: ReactNode
  tone?: "good" | "bad"
  said: string
  to?: string | null
}

/** A share won at least this high is drawn in the colour of a win, at most `LOW` in that of a loss. */
const HIGH = 0.55
const LOW = 0.45

/** Whether a record won enough or few enough of its games to colour. */
export function wonTone(wins: number, losses: number): Figure["tone"] {
  const rate = wins / Math.max(1, wins + losses)
  return rate >= HIGH ? "good" : rate <= LOW ? "bad" : undefined
}

/** A cell: its figure over its words, saying in a tip what it counts; it opens the games it counts where it can. */
export function FigureCell({ figure }: { figure: Figure }) {
  const { main, under, tone, said, to } = figure
  const body = (
    <>
      <b>{main}</b>
      {under && <small>{under}</small>}
    </>
  )
  return (
    <td className="tn-ft-cell" data-tone={tone}>
      <Tip label={said}>
        {to ? (
          <Link className="tn-ft-figure" to={to} aria-label={said}>
            {body}
          </Link>
        ) : (
          <span className="tn-ft-figure" tabIndex={0} aria-label={said}>
            {body}
          </span>
        )}
      </Tip>
    </td>
  )
}

/**
 * The head of a column: its name, and what it counts in a tip. A name in parts breaks only between them where a phone
 * makes it break.
 */
export type FigureHead = { key: string; name: string | string[]; counts: string }

function HeadName({ name }: { name: FigureHead["name"] }) {
  if (typeof name === "string") return name
  return name.map((part, index) => (
    <Fragment key={index}>
      {index > 0 && " "}
      <span className="tn-ft-part">{part}</span>
    </Fragment>
  ))
}

/**
 * Lines of figures under named columns, every other line on a ground of its own. The line pointed at, or last touched,
 * is lit across with a ring round it, so its figures read as one line.
 */
export function FigureTable({
  label,
  first,
  heads,
  children,
}: {
  label: string
  /** The name of the first column, which names each line. */
  first: string
  heads: FigureHead[]
  children: ReactNode
}) {
  const lit = useRef<HTMLElement | null>(null)
  // A finger lights the line it lands on, until it lands on another.
  const touch = (event: PointerEvent<HTMLTableElement>) => {
    if (event.pointerType === "mouse") return
    const line = (event.target as Element).closest<HTMLElement>("tbody tr")
    if (!line || line === lit.current) return
    lit.current?.removeAttribute("data-lit")
    line.setAttribute("data-lit", "")
    lit.current = line
  }
  return (
    <table className="tn-ft" aria-label={label} onPointerDown={touch}>
      <thead>
        <tr>
          <th scope="col">{first}</th>
          {heads.map(({ key, name, counts }) => (
            <th key={key} scope="col" data-parts={typeof name === "string" ? undefined : ""}>
              <Tip label={counts}>
                <span tabIndex={0}>
                  <HeadName name={name} />
                </span>
              </Tip>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  )
}
