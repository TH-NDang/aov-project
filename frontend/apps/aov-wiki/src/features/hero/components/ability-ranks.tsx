import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { localizedRankLabel } from "../../../lib/hero-skill-labels"
import type { RankRow } from "../model/ability-numbers"
import { AbilityWords } from "./ability-words"
import "./ability-ranks.css"

const RANK_LABEL = /^(?:Lv\.?|Cấp)\s*(\d+)$/i

const holds = (label: string, name: string) => label.toLocaleLowerCase().includes(name.toLocaleLowerCase())

/**
 * An ability's numbers by rank, the versions of one slot in one table: under a heading each, the rows they share and the
 * rows that differ, which name the version they are of.
 */
export function AbilityRanks({
  columns,
  groups,
}: {
  columns: readonly string[]
  groups: readonly { title: string | null; rows: readonly RankRow[] }[]
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const shown = groups.filter((group) => group.rows.length)
  const ranked = columns.some((column) => RANK_LABEL.test(column))
  const label = ranked
    ? text("Thông số theo cấp chiêu", "Stats by ability level")
    : text("Thông số kỹ năng", "Ability stats")
  return (
    <div className="wiki-ability-ranks">
      <table>
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr>
            {/* The word for a rank once at the head of the row leaves the ranks their number, so six fit a phone. */}
            <th scope="col">{ranked ? text("Cấp", "Level") : text("Thông số", "Stat")}</th>
            {columns.map((column, n) => (
              <th scope="col" key={n}>
                {column.replace(RANK_LABEL, "$1")}
              </th>
            ))}
          </tr>
        </thead>
        {shown.map((group, g) => (
          <tbody key={g}>
            {group.title && (
              <tr className="wiki-ability-ranks-group">
                <th scope="rowgroup" colSpan={columns.length + 1}>
                  {group.title}
                </th>
              </tr>
            )}
            {group.rows.map((row, n) => {
              const name = localizedRankLabel(row.label, locale)
              return (
                <tr key={n}>
                  <th scope="row">
                    <AbilityWords>{name}</AbilityWords>
                    {/* A row that names its version itself does not say it twice. */}
                    {row.of.length > 0 && !(row.of.length === 1 && holds(name, row.of[0]!)) && (
                      <small>{row.of.join(", ")}</small>
                    )}
                  </th>
                  {columns.map((_, at) => (
                    <td key={at}>{row.values[at] ? <AbilityWords>{row.values[at]}</AbilityWords> : "—"}</td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        ))}
      </table>
    </div>
  )
}
