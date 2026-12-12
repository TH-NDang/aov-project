import { useMemo } from "react"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import { GameCurrencyIcon } from "@aov/ui/components/game-currency-icon"
import { useWikiContext, useWikiText } from "../../../context/wiki-context"
import type { BuildQuery } from "../../../lib/build-address"
import { warehouseStatLabel, warehouseStatValue } from "../../../lib/warehouse-types"
import { arcanaPageTotals } from "@aov/ui/lib/arcana-totals"
import { readArcanaPage, statsOf } from "./arcana-page-model"
import { buildGold, buildTotals } from "./build-model"
import type { BuildCatalog } from "./use-build-catalog"
import "./build-totals.css"

/**
 * What the build adds up to: the gold its items cost, then each stat the items and the arcana page give together. A
 * stat both give says how much comes from each.
 */
export function BuildTotals({
  query,
  items,
  catalog,
}: {
  query: BuildQuery
  items: readonly (string | null)[]
  catalog: BuildCatalog
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const gold = buildGold(items, (code) => catalog.item.get(code)?.content.price)
  const totals = useMemo(
    () =>
      buildTotals(
        items.map((code) => (code ? (catalog.item.get(code)?.content.stats ?? []) : [])),
        arcanaPageTotals(readArcanaPage(query.slots, catalog.arcana.arcana), statsOf(catalog.arcana.arcana)),
      ),
    [items, query.slots, catalog],
  )
  if (!gold && !totals.length) return null
  const value = (amount: number, unit: string | null) => warehouseStatValue({ key: "", value: amount, unit }, locale)

  return (
    <dl className="wiki-build-totals" aria-label={text("Tổng của build", "Build totals")}>
      {gold > 0 && (
        <div className="wiki-build-total" data-kind="gold">
          <dt>
            <GameCurrencyIcon currency="gold" size={18} />
            <span className="sr-only">{text("Giá", "Cost")}</span>
          </dt>
          <dd>{text(`${formatGameNumber(gold)} vàng`, `${formatGameNumber(gold)} gold`)}</dd>
        </div>
      )}
      {totals.map((total) => {
        const both = total.items !== 0 && total.arcana !== 0
        return (
          <div key={`${total.key}|${total.unit ?? ""}`} className="wiki-build-total">
            <dt>{warehouseStatLabel(total.key, undefined, locale)}</dt>
            <dd>
              {value(total.items + total.arcana, total.unit)}
              {both && (
                <small>
                  {text(
                    `đồ ${value(total.items, total.unit)} + ngọc ${value(total.arcana, total.unit)}`,
                    `items ${value(total.items, total.unit)} + arcana ${value(total.arcana, total.unit)}`,
                  )}
                </small>
              )}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}
