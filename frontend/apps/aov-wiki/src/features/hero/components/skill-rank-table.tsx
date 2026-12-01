import { useEffect, useRef, type ReactNode } from "react"
import { isCooldownLabel } from "@aov/ui/lib/skill-kit"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { columnRank, reducedCooldown } from "../../../lib/skill-settings"
import { localizedRankLabel } from "../model/hero-skill-labels"
import { rowKey, type LevelTable } from "@aov/ui/lib/skill-variants"
import "./skill-rank-table.css"

const RANK_LABEL = /^(?:Lv\.?|Cấp)\s*(\d+)$/i

/**
 * A skill's numbers by rank, the rank the reader set standing out. Given the table of the skill it varies, the cells
 * that differ show the old value under the new one and a row the base does not have is marked new.
 */
export function SkillRankTable({
  table,
  base,
  chosenRank,
  reduction,
  rich,
  focus,
}: {
  table: LevelTable
  base?: LevelTable
  chosenRank: number | null
  reduction: number
  rich: (value: string) => ReactNode
  /** Changes when another skill is shown, so the chosen rank's column is brought into view again. */
  focus?: string
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const { columns, rows } = table
  const label = columns.some((column) => RANK_LABEL.test(column))
    ? text("Thông số theo cấp chiêu", "Stats by ability level")
    : text("Thông số kỹ năng", "Ability stats")
  // On a narrow screen the table scrolls sideways; the chosen rank's column is brought into it, the page stays put.
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const cell = box.current?.querySelector<HTMLElement>("thead [data-chosen]")
    if (box.current && cell) box.current.scrollLeft = cell.offsetLeft - (box.current.clientWidth - cell.offsetWidth) / 2
  }, [chosenRank, focus])
  if (!columns.length || !rows.length) return null
  const baseRows = base && new Map(base.rows.map((row) => [rowKey(row.label), row.values]))
  return (
    <div className="wiki-rank-scroll" tabIndex={0} role="region" aria-label={label} ref={box}>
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
              <th
                scope="col"
                key={i}
                data-chosen={(chosenRank != null && columnRank(column) === chosenRank) || undefined}
              >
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
                {columns.map((column, j) => {
                  const value = row.values[j]
                  const was = old?.[j]
                  const changed = old && String(was ?? "").trim() !== String(value ?? "").trim()
                  const chosen = (chosenRank != null && columnRank(column) === chosenRank) || undefined
                  // Only the cooldown row reads the reduction; the game writes it as seconds with or without "s".
                  const reduced =
                    reduction > 0 && value != null && isCooldownLabel(row.label)
                      ? /^(\d+(?:[.,]\d+)?)\s*(s|giây)?$/i.exec(String(value).trim())
                      : null
                  return (
                    <td key={j} data-chosen={chosen} data-changed={changed || undefined}>
                      {value == null
                        ? "—"
                        : reduced
                          ? `${reducedCooldown(Number(reduced[1]!.replace(",", ".")), reduction)}${reduced[2] ? "s" : ""}`
                          : rich(String(value))}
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
