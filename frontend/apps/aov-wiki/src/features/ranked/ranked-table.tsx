import { HeroTierMark } from "@aov/ui/components/hero-tier-mark"
import { MarketHeading } from "../../components/market-heading"
import { RankingSpark } from "../../components/ranking-trend"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { MEASURE_NAMES, measureText, type RankingRow, type RankingSort } from "../../lib/ranking-series"
import type { HeroLink } from "../../lib/use-hero-links"
import { RankedFace, RankedKinds, RankedTier } from "./ranked-hero"
import { RankedBeside } from "./ranked-beside"
import { viewMeasures, type RankedView } from "./ranked-list"
import type { Ranked } from "./use-ranked"
import "./ranked-table.css"

/**
 * Every hero of the board as a table on a wide page: the rates with the hero's tier and the win rate's trend, or what a
 * hero does in a match. Each cell holds the value and how much it moved over the comparison; over all markets, the tier
 * of each market and how far apart they are instead. A heading sorts by its column, a second press turns the order
 * round. A row opens the hero in full.
 */
export function RankedTable({
  rows,
  view,
  sort,
  ascending,
  byChange,
  links,
  ranked,
  onOpen,
  onSort,
}: {
  rows: readonly RankingRow[]
  view: RankedView
  sort: RankingSort
  ascending: boolean
  byChange: boolean
  links: ReadonlyMap<string, HeroLink>
  ranked: Ranked
  onOpen: (heroId: string) => void
  onSort: (sort: RankingSort) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const measures = viewMeasures(view)
  const rates = view !== "figures"
  const history = new Map(ranked.series?.heroes.map((hero) => [hero.heroId, hero.winRate]))
  const own = (rates && ranked.blend?.markets) || []
  const trend = rates && !ranked.blend && (ranked.series?.snapshots.length ?? 0) > 2
  const heading = (key: RankingSort, label: string) => (
    <th
      key={key}
      scope="col"
      data-key={key}
      aria-sort={key === sort ? (ascending ? "ascending" : "descending") : undefined}
    >
      <button type="button" onClick={() => onSort(key)}>
        {label}
        <WikiIcon name="chevron" size={14} />
      </button>
    </th>
  )
  return (
    <table
      className="wiki-ranked-table"
      data-by-change={byChange || undefined}
      data-blend={own.length ? "" : undefined}
    >
      <thead>
        <tr>
          <th scope="col" className="wiki-ranked-place">
            <span className="sr-only">{text("Thứ tự", "Place")}</span>
          </th>
          <th scope="col" className="wiki-ranked-who">
            {text("Tướng", "Hero")}
          </th>
          {rates && heading("tier", text("Tier", "Tier"))}
          {own.map(({ regionCode }) => (
            <th key={regionCode} scope="col" className="wiki-ranked-own">
              <MarketHeading code={regionCode} short />
            </th>
          ))}
          {measures.map((key) => heading(key, text(...MEASURE_NAMES[key].short)))}
          {trend && (
            <th scope="col" className="wiki-ranked-spark">
              {text("Xu hướng", "Win trend")}
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, at) => {
          const link = links.get(row.heroId)
          return (
            <tr key={row.heroId} onClick={() => onOpen(row.heroId)}>
              <td className="wiki-ranked-place">{at + 1}</td>
              <th scope="row" className="wiki-ranked-who">
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    onOpen(row.heroId)
                  }}
                >
                  <RankedFace link={link} code={row.heroCode} size={36} />
                  <span>{link?.name ?? row.heroCode}</span>
                </button>
                <span className="wiki-ranked-who-kinds">
                  <RankedKinds kinds={ranked.kinds.get(row.heroId)} />
                </span>
              </th>
              {rates && (
                <td data-key="tier">
                  <RankedTier row={row} />
                </td>
              )}
              {own.map(({ regionCode }) => {
                const tier = row.markets?.get(regionCode)?.tier
                return (
                  <td key={regionCode} className="wiki-ranked-own">
                    {tier ? <HeroTierMark tier={tier.tier} size={18} /> : "—"}
                  </td>
                )
              })}
              {measures.map((key) => (
                <td key={key} data-sorted={key === sort || undefined}>
                  <span className="wiki-ranked-cell">
                    <b>{measureText(key, row.now[key], locale)}</b>
                    <RankedBeside row={row} measure={key} strong={byChange && key === sort} />
                  </span>
                </td>
              ))}
              {trend && (
                <td className="wiki-ranked-spark">
                  <RankingSpark values={history.get(row.heroId) ?? []} />
                </td>
              )}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
