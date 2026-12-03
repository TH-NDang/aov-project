import type { ReactNode } from "react"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { localizedRankLabel } from "../model/hero-skill-labels"
import { rowKey, type LevelTable } from "@aov/ui/lib/skill-variants"
import "./skill-rank-table.css"

const RANK_LABEL = /^(?:Lv\.?|Cấp)\s*(\d+)$/i

/**
 * A skill's numbers by rank, as the game lists them. Given the table of the skill it varies, the cells that differ show
 * the old value under the new one and a row the base does not have is marked new.
 */
export function SkillRankTable({
  table,
  base,
  rich,
}: {
  table: LevelTable
  base?: LevelTable
  rich: (value: string) => ReactNode
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const { columns, rows } = table
  const label = columns.some((column) => RANK_LABEL.test(column))
    ? text("Thông số theo cấp chiêu", "Stats by ability level")
    : text("Thông số kỹ năng", "Ability stats")
  if (!columns.length || !rows.length) return null
  const baseRows = base && new Map(base.rows.map((row) => [rowKey(row.label), row.values]))
  return (
    <div className="wiki-rank-scroll" tabIndex={0} role="region" aria-label={label}>
      {/* The title sits outside the table so it stays in view while a narrow screen scrolls the ranks. */}
      <p className="wiki-rank-title" aria-hidden="true">
        {label}
      </p>
      <table>
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr>
            <th scope="col">{text("Thông số", "Stat")}</th>
            {columns.map((column, i) => (
              <th scope="col" key={i}>
                {column.replace(RANK_LABEL, text("Cấp $1", "Lv $1"))}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const old = baseRows?.get(rowKey(row.label))
            return (
              <tr key={i}>
                <th scope="row">
                  {rich(localizedRankLabel(row.label, locale))}
                  {baseRows && !old && <span className="wiki-rank-new">{text("mới", "new")}</span>}
                </th>
                {columns.map((_, j) => {
                  const value = row.values[j]
                  const was = old?.[j]
                  const changed = old && String(was ?? "").trim() !== String(value ?? "").trim()
                  return (
                    <td key={j} data-changed={changed || undefined}>
                      {value == null ? "—" : rich(String(value))}
                      {changed && (
                        <del>
                          <span className="sr-only">{text("trước là ", "was ")}</span>
                          {was == null || was === "" ? "—" : String(was)}
                        </del>
                      )}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
