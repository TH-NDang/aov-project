import { changeKindRank } from "@aov/ui/lib/change-kinds"
import { useId, useState } from "react"
import { RankingChange } from "../../components/ranking-change"
import { SlideRow } from "../../components/slide-row"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { MEASURE_NAMES, measureText, RANKING_RATES, type RankingRow } from "../../lib/ranking-series"
import type { HeroLink } from "../../lib/use-hero-links"
import { RankedFace, RankedKinds } from "./ranked-hero"
import "./patched-heroes.css"

/** How many cards a wide page shows before the rest are asked for: two rows. */
const FIRST = 8

/**
 * The heroes the compared patches changed, each with its three rates before and after: whether a buff or a nerf did
 * what it was for. Buffs come first and nerfs after, each by how far the win rate went. A press opens the hero.
 */
export function PatchedHeroes({
  rows,
  kinds,
  links,
  compact,
  pending,
  onOpen,
}: {
  rows: readonly RankingRow[]
  kinds: ReadonlyMap<string, readonly string[]>
  links: ReadonlyMap<string, HeroLink>
  compact: boolean
  pending: boolean
  onOpen: (row: RankingRow) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const titleId = useId()
  const [whole, setWhole] = useState(false)
  const rank = (row: RankingRow) => Math.min(...(kinds.get(row.heroId) ?? []).map(changeKindRank))
  const patched = rows
    .filter((row) => kinds.has(row.heroId))
    .sort((a, b) => rank(a) - rank(b) || Math.abs(b.change.winRate ?? 0) - Math.abs(a.change.winRate ?? 0))
  if (!patched.length && !pending) return null
  const listed = compact || whole || patched.length <= FIRST + 1 ? patched : patched.slice(0, FIRST)
  const cards = listed.map((row) => (
    <li key={row.heroId}>
      <button type="button" className="wiki-ranked-patched-card" onClick={() => onOpen(row)}>
        <span className="wiki-ranked-patched-who">
          <RankedFace link={links.get(row.heroId)} code={row.heroCode} size={36} />
          <span>
            <strong>{links.get(row.heroId)?.name ?? row.heroCode}</strong>
            <span className="wiki-ranked-patched-kinds">
              <RankedKinds kinds={kinds.get(row.heroId)} />
            </span>
          </span>
        </span>
        <span className="wiki-ranked-patched-rates">
          {RANKING_RATES.map((rate) => (
            <span key={rate}>
              <span>{text(...MEASURE_NAMES[rate].short)}</span>
              <b>{measureText(rate, row.now[rate], locale)}</b>
              <RankingChange measure={rate} change={row.change[rate]} />
            </span>
          ))}
        </span>
      </button>
    </li>
  ))
  return (
    <section className="wiki-ranked-patched" aria-labelledby={titleId} aria-busy={pending || undefined}>
      <header className="wiki-ranked-head">
        <h2 id={titleId}>{text("Tướng được chỉnh", "Heroes changed")}</h2>
        {patched.length > 0 && <small>{patched.length}</small>}
      </header>
      {!patched.length ? (
        <span className="wiki-skeleton wiki-ranked-patched-waiting" />
      ) : compact ? (
        <SlideRow as="ul" className="wiki-ranked-patched-slide" row={{ className: "wiki-ranked-patched-list" }}>
          {cards}
        </SlideRow>
      ) : (
        <ul className="wiki-ranked-patched-list">{cards}</ul>
      )}
      {listed.length < patched.length && (
        <button type="button" className="wiki-ranked-patched-more" onClick={() => setWhole(true)}>
          {text(`Xem cả ${patched.length} tướng`, `See all ${patched.length} heroes`)}
          <WikiIcon name="chevron" size={16} />
        </button>
      )}
    </section>
  )
}
