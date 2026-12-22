import { RankingChange } from "../../components/ranking-change"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import {
  MEASURE_NAMES,
  measureText,
  RANKING_RATES,
  type RankingMeasure,
  type RankingRow,
  type RankingSort,
} from "../../lib/ranking-series"
import type { HeroLink } from "../../lib/use-hero-links"
import { RankedFace, RankedKinds, RankedTier } from "./ranked-hero"
import "./ranked-rows.css"

/**
 * Every hero of the board on a phone: one press-wide row a hero, the figure the list is in the order of large at the
 * end with its move, and the other rates in small print under the name. A press opens the hero in a sheet.
 */
export function RankedRows({
  rows,
  sort,
  links,
  kinds,
  onOpen,
}: {
  rows: readonly RankingRow[]
  sort: RankingSort
  links: ReadonlyMap<string, HeroLink>
  kinds: ReadonlyMap<string, readonly string[]>
  onOpen: (heroId: string) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const lead: RankingMeasure = sort === "tier" ? "winRate" : sort
  const rest = RANKING_RATES.filter((key) => key !== lead)
  return (
    <ol className="wiki-ranked-rows">
      {rows.map((row, at) => (
        <li key={row.heroId}>
          <button type="button" onClick={() => onOpen(row.heroId)}>
            <span className="wiki-ranked-rows-place">{at + 1}</span>
            <RankedFace link={links.get(row.heroId)} code={row.heroCode} size={40} />
            <span className="wiki-ranked-rows-who">
              <span className="wiki-ranked-rows-name">
                <strong>{links.get(row.heroId)?.name ?? row.heroCode}</strong>
                <RankedKinds kinds={kinds.get(row.heroId)} />
              </span>
              <span className="wiki-ranked-rows-rest">
                <RankedTier row={row} size={18} brief />
                {rest.slice(0, 2).map((key) => (
                  <span key={key}>
                    {text(...MEASURE_NAMES[key].short)} {measureText(key, row.now[key], locale)}
                  </span>
                ))}
              </span>
            </span>
            <span className="wiki-ranked-rows-lead">
              <b>{measureText(lead, row.now[lead], locale)}</b>
              <RankingChange measure={lead} change={row.change[lead]} />
            </span>
          </button>
        </li>
      ))}
    </ol>
  )
}
