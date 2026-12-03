import { AlertTriangle } from "lucide-react"
import { skillSourceTable } from "@aov/ui/lib/skill-rank-values"
import { rowKey } from "@aov/ui/lib/skill-variants"
import { cn } from "@aov/ui/lib/utils"
import type { Skill } from "@/lib/hero-types"
import { AdminEntityText } from "../../../terminology/catalog"
import { SkillRankSummaryHeading } from "./skill-rank-summary-heading"

const cell = (value: unknown) => String(value ?? "").trim()

/**
 * A skill's numbers at each rank as the game lists them, with a summary of each row. Given the skill it varies, a
 * variant's table marks what differs, as the Wiki does: a changed cell keeps the old number struck under the new one,
 * and a row the base skill does not have is marked new. A variant whose numbers are all the base skill's shows no
 * table: the line of what it keeps says so already.
 */
export function SkillLevelTable({ skill, base, locale }: { skill: Skill; base?: Skill; locale?: string }) {
  const { columns, rows } = skillSourceTable(skill)
  if (!rows.length) return null
  const baseRows = base ? new Map(skillSourceTable(base).rows.map((row) => [rowKey(row.label), row])) : null
  const sameAsBase =
    !!baseRows &&
    baseRows.size === rows.length &&
    rows.every((row) => {
      const old = baseRows.get(rowKey(row.label))
      return (
        !!old &&
        old.values.length === row.values.length &&
        row.values.every((value, position) => cell(value) === cell(old.values[position]))
      )
    })
  if (sameAsBase) return null
  return (
    <div
      className="max-w-full overflow-x-auto rounded-lg border"
      tabIndex={0}
      aria-label={`Thông số theo cấp kỹ năng ${skill.skillKey}`}
    >
      <table className="w-full border-collapse text-left text-xs tabular-nums">
        <caption className="sr-only">Thông số theo cấp chiêu</caption>
        <thead>
          <tr className="border-b bg-muted/40">
            <th scope="col" className="sticky left-0 z-10 min-w-28 bg-muted px-3 py-2.5 font-medium">
              Thông số
            </th>
            {columns.map((column, index) => (
              <th scope="col" key={index} className="min-w-12 px-2 py-2.5 text-center font-medium">
                {column}
              </th>
            ))}
            {columns.length > 1 && (
              <th scope="col" className="min-w-36 border-l px-3 py-2.5 font-medium">
                <SkillRankSummaryHeading locale={locale} />
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const old = baseRows?.get(rowKey(row.label))
            const added = !!baseRows && !old
            return (
              <tr key={index} className="border-b last:border-0">
                <th scope="row" className="sticky left-0 bg-card px-3 py-2.5 font-medium">
                  <span className="flex items-center gap-2">
                    {row.label}
                    {added && <span className="font-semibold text-(--aov-accent)">mới</span>}
                    {row.reviewRequired && (
                      <span title="Nhãn và giá trị cần đối chiếu nguồn">
                        <AlertTriangle className="size-3 shrink-0 text-(--aov-warning)" />
                        <span className="sr-only">Cần đối chiếu</span>
                      </span>
                    )}
                  </span>
                </th>
                {row.values.map((value, position) => {
                  const before = old?.values[position]
                  const changed = !!old && cell(before) !== cell(value)
                  return (
                    <td
                      key={position}
                      colSpan={row.values.length === 1 ? Math.max(1, columns.length) : undefined}
                      className={cn("px-2 py-2.5 text-center", changed && "bg-(--aov-accent-soft)")}
                    >
                      <span className={cn(changed && "font-semibold text-(--aov-accent-strong)")}>
                        <AdminEntityText text={value ?? "—"} />
                      </span>
                      {changed && (
                        <s className="block text-muted-foreground" aria-label={`trước: ${cell(before) || "—"}`}>
                          <AdminEntityText text={cell(before) || "—"} />
                        </s>
                      )}
                    </td>
                  )
                })}
                {columns.length > 1 && (
                  <td className="min-w-36 border-l bg-muted/15 px-3 py-2.5">
                    <AdminEntityText text={row.summary ?? "—"} />
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
