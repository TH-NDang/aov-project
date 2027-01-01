import { useId, useState } from "react"
import { WayMark } from "../../components/ranking-change"
import { ViewSwitch } from "../../components/view-switch"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import {
  MEASURE_NAMES,
  measureText,
  RANKING_RATES,
  rankingMovers,
  type RankingRate,
  type RankingRow,
} from "../../lib/ranking-series"
import type { HeroLink } from "../../lib/use-hero-links"
import { RankedFace } from "./ranked-hero"
import "./ranked-movers.css"

/** How many risers and how many fallers a panel lists. */
const COUNT = { wide: 5, compact: 3 }

/**
 * The heroes whose win, pick and ban rates rose and fell the most over the comparison, whether or not a patch touched
 * them: a patch moves more than the heroes it names. Each rate has a panel on a wide page; a phone shows one at a time.
 * A row says what the rate was, what it is and by how much it moved, in numbers alone.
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
  if (RANKING_RATES.every((key) => !rows.some((row) => row.change[key] !== null))) return null
  const panels = (compact ? [rate] : RANKING_RATES).map((key) => ({
    key,
    ...rankingMovers(rows, key, compact ? COUNT.compact : COUNT.wide),
  }))

  const amount = (change: number) =>
    change
      .toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: "always" })
      .replace("-", "−")
  const seeAll = (key: RankingRate) => (
    <button type="button" className="wiki-ranked-mover-all" onClick={() => onSeeAll(key)}>
      {text("Xem hết", "See all")}
      <WikiIcon name="arrow" size={14} />
    </button>
  )
  const side = (key: RankingRate, way: "up" | "down", name: string, list: readonly RankingRow[]) =>
    list.length > 0 && (
      <div className="wiki-ranked-mover-side">
        <h4>
          <WayMark way={way} />
          {name}
        </h4>
        <ul aria-label={name}>
          {list.map((row) => (
            <li key={row.heroId}>
              <button type="button" className="wiki-ranked-mover" onClick={() => onOpen(row)}>
                <span className="wiki-ranked-mover-face">
                  <RankedFace link={links.get(row.heroId)} code={row.heroCode} size={32} />
                </span>
                <span className="wiki-ranked-mover-name">{links.get(row.heroId)?.name ?? row.heroCode}</span>
                <span className="wiki-ranked-mover-rate">
                  <span>{measureText(key, row.before[key], locale)}</span> {measureText(key, row.now[key], locale)}
                </span>
                <b>{amount(row.change[key]!)}</b>
              </button>
            </li>
          ))}
        </ul>
      </div>
    )
  return (
    <section className="wiki-ranked-movers" aria-labelledby={titleId}>
      <header>
        <h2 id={titleId}>{text("Tăng giảm mạnh nhất", "Biggest moves")}</h2>
        {compact && seeAll(rate)}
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
        {panels.map(({ key, up, down }) => (
          <article key={key} aria-label={text(...MEASURE_NAMES[key].name)}>
            {!compact && (
              <h3>
                {text(...MEASURE_NAMES[key].name)}
                {seeAll(key)}
              </h3>
            )}
            {side(key, "up", text("Tăng", "Rising"), up)}
            {side(key, "down", text("Giảm", "Falling"), down)}
            {!up.length && !down.length && <p>{text("Hầu như không đổi.", "Hardly any change.")}</p>}
          </article>
        ))}
      </div>
    </section>
  )
}
