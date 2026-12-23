import { ChevronRight } from "lucide-react"
import { HeroTierMark } from "@aov/ui/components/hero-tier-mark"
import { HeroFace } from "@/components/hero-line"
import { METRICS, RATES, change, formatValue, tierOf, type RankingRow, type SortKey } from "./ranking-model"
import { Move } from "./ranking-table"
import "./ranking-list.css"

/** The heroes on a narrow screen: each with its tier, its rates and the number the list is sorted by. */
export function RankingList({
  rows,
  sort,
  heads,
  onOpen,
}: {
  rows: readonly RankingRow[]
  sort: SortKey
  heads: Map<string, string> | undefined
  onOpen: (heroId: string) => void
}) {
  // Beside the number the list is sorted by there is room for two of the others.
  const rates = sort === "TIER" ? RATES : RATES.filter((metric) => metric !== sort).slice(0, 2)
  return (
    <ul>
      {rows.map((row) => {
        const { hero } = row
        const tier = tierOf(row)
        const open = hero.values.filter((value) => value.needsReview)
        return (
          <li key={hero.heroId}>
            <button type="button" className="rkl" onClick={() => onOpen(hero.heroId)}>
              <HeroFace url={heads?.get(hero.heroCode)} />
              <span className="rkl-who">
                <span className="rkl-name">
                  <span className="type-label truncate">{hero.nameOnScreen}</span>
                  {sort !== "TIER" && tier && <HeroTierMark tier={tier.tier} size={18} />}
                </span>
                <span className="rkl-rates type-meta">
                  {open.length ? (
                    <span className="rkl-open">
                      {open.some((value) => value.number == null) ? "Còn số trống" : "Còn số chưa chắc"}
                    </span>
                  ) : (
                    rates.map((metric) => (
                      <span key={metric}>
                        {METRICS[metric].short} {formatValue(metric, row.values[metric]?.number, { digits: 1 })}
                      </span>
                    ))
                  )}
                </span>
              </span>
              {sort === "TIER" ? (
                tier && <HeroTierMark tier={tier.tier} size={24} />
              ) : (
                <span className="rkl-number">
                  <span className="type-label">{formatValue(sort, row.values[sort]?.number)}</span>
                  {row.previous && (
                    <span className="type-meta">
                      <Move metric={sort} delta={change(row, sort)} />
                    </span>
                  )}
                </span>
              )}
              <ChevronRight aria-hidden />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
