import { HeroTierMark } from "@aov/ui/components/hero-tier-mark"
import { marketName } from "@aov/ui/lib/locale-text"
import { useId } from "react"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { strongEverywhere, tierGaps, type RankingBlend } from "../../lib/ranking-blend"
import type { RankingRow } from "../../lib/ranking-series"
import type { HeroLink } from "../../lib/use-hero-links"
import { RankedFace } from "./ranked-hero"
import "./ranked-agreement.css"

const COUNT = { wide: 6, compact: 4 }

/**
 * What only several markets together can tell: the heroes that are strong wherever the game is played, which a reader
 * can trust the most, and those one market rates high and another low. Each hero with its tier in every market.
 */
export function RankedAgreement({
  blend,
  links,
  compact,
  onOpen,
}: {
  blend: RankingBlend
  links: ReadonlyMap<string, HeroLink>
  compact: boolean
  onOpen: (heroId: string) => void
}) {
  const text = useWikiText()
  const count = compact ? COUNT.compact : COUNT.wide
  const list = { blend, links, onOpen }
  return (
    <div className="wiki-ranked-agreement">
      <TierList
        {...list}
        title={text("Mạnh ở mọi khu vực", "Strong in every region")}
        rows={strongEverywhere(blend.rows, blend.markets.length, count)}
      />
      <TierList
        {...list}
        title={text("Mỗi nơi một khác", "Not the same everywhere")}
        rows={tierGaps(blend.rows, blend.markets.length, count)}
      />
    </div>
  )
}

function TierList({
  title,
  rows,
  blend,
  links,
  onOpen,
}: {
  title: string
  rows: readonly RankingRow[]
  blend: RankingBlend
  links: ReadonlyMap<string, HeroLink>
  onOpen: (heroId: string) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const titleId = useId()
  if (!rows.length) return null
  return (
    <section aria-labelledby={titleId}>
      <header className="wiki-ranked-head">
        <h2 id={titleId}>{title}</h2>
      </header>
      <table className="wiki-ranked-tiers">
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">{text("Tướng", "Hero")}</span>
            </th>
            {blend.markets.map(({ regionCode }) => (
              <th key={regionCode} scope="col">
                {marketName(regionCode, locale)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.heroId} onClick={() => onOpen(row.heroId)}>
              <th scope="row">
                <button type="button" onClick={(event) => (event.stopPropagation(), onOpen(row.heroId))}>
                  <RankedFace link={links.get(row.heroId)} code={row.heroCode} size={28} />
                  <span>{links.get(row.heroId)?.name ?? row.heroCode}</span>
                </button>
              </th>
              {blend.markets.map(({ regionCode }) => (
                <td key={regionCode}>
                  <HeroTierMark tier={row.markets!.get(regionCode)!.tier!.tier} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
