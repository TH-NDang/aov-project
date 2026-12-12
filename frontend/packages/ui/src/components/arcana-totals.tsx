import { gameplayIcons } from "./gameplay-icons"
import { formatArcanaTotal, type ArcanaStat } from "@aov/ui/lib/arcana-totals"
import { itemStatDefinitionByCode } from "@aov/ui/lib/item-description"
import { localeText } from "@aov/ui/lib/locale-text"
import "./arcana-totals.css"

/**
 * An arcana page's stats added up, one line per stat in a single column: its picture and name on the left, its figure
 * lined up on the right, the way the game's arcana panel sums a page. Totals come from `arcanaPageTotals`; nothing is
 * drawn for an empty page.
 */
export function ArcanaTotals({
  totals,
  locale,
  className,
}: {
  totals: readonly ArcanaStat[]
  locale: string
  className?: string
}) {
  const text = localeText(locale)
  if (!totals.length) return null
  return (
    <dl
      className={className ? `aov-arcana-totals ${className}` : "aov-arcana-totals"}
      aria-label={text("Tổng chỉ số ngọc", "Arcana page totals")}
    >
      {totals.map((total) => {
        const stat = itemStatDefinitionByCode(total.key)
        const Icon = stat ? gameplayIcons[stat.icon] : undefined
        return (
          <div key={`${total.key}|${total.unit ?? ""}`} className="aov-arcana-total">
            <dt>
              <span className="aov-arcana-total-icon" aria-hidden="true">
                {Icon && <Icon />}
              </span>
              {stat ? text(stat.vi, stat.en) : total.key.replace(/[-_]/g, " ")}
            </dt>
            <dd>{formatArcanaTotal(total)}</dd>
          </div>
        )
      })}
    </dl>
  )
}
