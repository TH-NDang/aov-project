import { gameplayIcons } from "./gameplay-icons"
import { MetaFacts } from "./meta-facts"
import { formatArcanaTotal, type ArcanaStat } from "@aov/ui/lib/arcana-totals"
import { itemStatDefinitionByCode } from "@aov/ui/lib/item-description"
import { localeText } from "@aov/ui/lib/locale-text"
import "./arcana-totals.css"

/**
 * An arcana page's stats added up, one plate per stat with its picture, name and figure, the way the game's arcana
 * panel sums a page. Totals come from `arcanaPageTotals`; nothing is drawn for an empty page.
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
  return (
    <MetaFacts
      look="chips"
      className={className ? `aov-arcana-totals ${className}` : "aov-arcana-totals"}
      label={text("Tổng chỉ số ngọc", "Arcana page totals")}
      facts={totals.map((total) => {
        const stat = itemStatDefinitionByCode(total.key)
        const Icon = stat ? gameplayIcons[stat.icon] : undefined
        return {
          key: `${total.key}|${total.unit ?? ""}`,
          icon: Icon && <Icon />,
          value: (
            <>
              {stat ? text(stat.vi, stat.en) : total.key.replace(/[-_]/g, " ")}{" "}
              <b className="aov-arcana-total-value">{formatArcanaTotal(total)}</b>
            </>
          ),
        }
      })}
    />
  )
}
