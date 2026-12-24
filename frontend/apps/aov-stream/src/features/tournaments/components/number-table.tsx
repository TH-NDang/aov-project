import type { ReactNode } from "react"
import "./number-table.css"

/** A column of figures: its name, and whether the list is ordered by it. */
export type NumberColumn = { key: string; head: ReactNode; ordered?: boolean }

/** The controls over a table of figures, then a line of what they say. */
export function NumberBar({ children, note }: { children: ReactNode; note: ReactNode }) {
  return (
    <div className="tn-ptable-bar">
      {children}
      <p>{note}</p>
    </div>
  )
}

/** Players or teams a line each, with their figures under named columns; the one the list is ordered by is underlined. */
export function NumberTable({
  label,
  first,
  long = false,
  columns,
  children,
}: {
  label: string
  /** The name of the first column, which names each line. */
  first: string
  /** Whether the lines carry whole names of teams, which need more room than nicknames. */
  long?: boolean
  columns: NumberColumn[]
  children: ReactNode
}) {
  return (
    <table className="tn-ptable" data-names={long ? "long" : undefined} aria-label={label}>
      <thead>
        <tr>
          <th scope="col">{first}</th>
          {columns.map(({ key, head, ordered }) => (
            <th key={key} scope="col" aria-sort={ordered ? "descending" : "none"}>
              {head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  )
}

/** One line of the table: who it is of, then a cell a column. */
export function NumberRow({
  who,
  columns,
  cell,
}: {
  who: ReactNode
  columns: NumberColumn[]
  /** The figure of a column, a dash where there is none. */
  cell: (key: string) => ReactNode
}) {
  return (
    <tr>
      <th scope="row">{who}</th>
      {columns.map(({ key, ordered }) => (
        <td key={key} data-by={ordered || undefined}>
          {cell(key) || "–"}
        </td>
      ))}
    </tr>
  )
}
