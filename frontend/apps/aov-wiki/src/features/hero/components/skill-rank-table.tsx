import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react"
import { WikiIcon } from "../../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import { localizedRankLabel } from "../model/hero-skill-labels"
import { rowKey, type LevelTable } from "@aov/ui/lib/skill-variants"
import "./skill-rank-table.css"

const RANK_LABEL = /^(?:Lv\.?|Cấp)\s*(\d+)$/i

/** Whether columns run on past the right edge of the box, read again as it scrolls or either it or the table resizes. */
function useMoreToTheRight(box: RefObject<HTMLElement | null>, table: LevelTable) {
  const [more, setMore] = useState(false)
  // Read before the first paint, so a table that fits never flashes the hint.
  useLayoutEffect(() => {
    const element = box.current
    if (!element) return
    const read = () => setMore(element.scrollLeft + element.clientWidth < element.scrollWidth - 1)
    read()
    element.addEventListener("scroll", read, { passive: true })
    const sizes = new ResizeObserver(read)
    sizes.observe(element)
    for (const child of element.children) sizes.observe(child)
    return () => {
      element.removeEventListener("scroll", read)
      sizes.disconnect()
    }
  }, [box, table])
  return more
}

/**
 * A skill's numbers by rank, as the game lists them. Given the table of the skill it varies, the cells that differ show
 * the old value under the new one and a row the base does not have is marked new. While more ranks hide to the right,
 * that edge fades under a small arrow.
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
  const box = useRef<HTMLDivElement>(null)
  const more = useMoreToTheRight(box, table)
  const label = columns.some((column) => RANK_LABEL.test(column))
    ? text("Thông số theo cấp chiêu", "Stats by ability level")
    : text("Thông số kỹ năng", "Ability stats")
  if (!columns.length || !rows.length) return null
  const baseRows = base && new Map(base.rows.map((row) => [rowKey(row.label), row.values]))
  return (
    <div className="wiki-rank-frame" data-more={more || undefined}>
      <div ref={box} className="wiki-rank-scroll" tabIndex={0} role="region" aria-label={label}>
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
      {/* Only says there is more: a swipe or the scrollbar moves the table, and a tap goes through to the cells. */}
      <span className="wiki-rank-more" aria-hidden="true">
        <WikiIcon name="chevronRight" size={14} />
      </span>
    </div>
  )
}
