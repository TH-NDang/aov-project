import { useId, useState } from "react"
import { RankingChange } from "../../components/ranking-change"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import {
  MEASURE_NAMES,
  RANKING_RATES,
  rankingMovers,
  type RankingRate,
  type RankingRow,
  measureText,
} from "../../lib/ranking-series"
import type { HeroLink } from "../../lib/use-hero-links"
import { RankedFace } from "./ranked-hero"
import { ViewSwitch } from "../../components/view-switch"
import "./ranked-movers.css"

/** How many risers and how many fallers a panel lists. */
const COUNT = { wide: 5, compact: 3 }

/**
 * The heroes whose win, pick and ban rates rose and fell the most over the comparison, whether or not a patch touched
 * them: a patch moves more than the heroes it names. Each rate has a panel on a wide page; a phone shows one at a time.
 * A bar's length is the size of the move beside the panel's largest.
 */
export function RankedMovers({
  rows,
  links,
  compact,
  onOpen,
  onSeeAll,
}: {
  rows: readonly RankingRow[]
  links: ReadonlyMap<string, HeroLink>
  compact: boolean
  onOpen: (row: RankingRow) => void
  /** Puts the whole list in the order of a rate's moves. */
  onSeeAll: (rate: RankingRate) => void
}) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const titleId = useId()
  const [rate, setRate] = useState<RankingRate>("winRate")
  const panels = (compact ? [rate] : RANKING_RATES).map((key) => ({
    key,
    ...rankingMovers(rows, key, compact ? COUNT.compact : COUNT.wide),
  }))
  if (RANKING_RATES.every((key) => !rows.some((row) => row.change[key] !== null))) return null

  const side = (key: RankingRate, way: "up" | "down", list: readonly RankingRow[], largest: number) => (
    <ul data-way={way} aria-label={way === "up" ? text("Tăng", "Up") : text("Giảm", "Down")}>
      {list.map((row) => (
        <li key={row.heroId}>
          <button type="button" className="wiki-ranked-mover" onClick={() => onOpen(row)}>
            <span className="wiki-ranked-mover-face">
              <RankedFace link={links.get(row.heroId)} code={row.heroCode} size={28} />
            </span>
            <span className="wiki-ranked-mover-name">{links.get(row.heroId)?.name ?? row.heroCode}</span>
            <span className="wiki-ranked-mover-now">{measureText(key, row.now[key], locale)}</span>
            <RankingChange measure={key} change={row.change[key]} />
            <span className="wiki-ranked-mover-bar" aria-hidden="true">
              <span style={{ width: `${(Math.abs(row.change[key]!) / largest) * 100}%` }} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
  return (
    <section className="wiki-ranked-movers" aria-labelledby={titleId}>
      <header className="wiki-ranked-head">
        <h2 id={titleId}>{text("Tăng giảm mạnh nhất", "Biggest moves")}</h2>
      </header>
      {compact && (
        <ViewSwitch
          label={text("Chỉ số", "Rate")}
          options={RANKING_RATES.map((key) => ({ value: key, label: text(...MEASURE_NAMES[key].name) }))}
          value={rate}
          onChange={setRate}
        />
      )}
      <div className="wiki-ranked-mover-panels">
        {panels.map(({ key, up, down }) => {
          const largest = Math.max(...[...up, ...down].map((row) => Math.abs(row.change[key]!)), 0.1)
          return (
            <article key={key} aria-label={text(...MEASURE_NAMES[key].name)}>
              {!compact && (
                <h3>
                  {text(...MEASURE_NAMES[key].name)}
                  <button type="button" onClick={() => onSeeAll(key)}>
                    {text("Xem hết", "See all")}
                    <WikiIcon name="arrow" size={14} />
                  </button>
                </h3>
              )}
              {up.length + down.length ? (
                <>
                  {up.length > 0 && side(key, "up", up, largest)}
                  {down.length > 0 && side(key, "down", down, largest)}
                </>
              ) : (
                <p>{text("Hầu như không đổi.", "Hardly any change.")}</p>
              )}
              {compact && (
                <button type="button" className="wiki-ranked-mover-all" onClick={() => onSeeAll(key)}>
                  {text("Xem hết", "See all")}
                  <WikiIcon name="arrow" size={14} />
                </button>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}
