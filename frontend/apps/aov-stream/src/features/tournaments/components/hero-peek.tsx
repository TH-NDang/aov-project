import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { WIKI_URL } from "../../../components/stream-shell"
import { Tip } from "../../../components/stream-tip"
import { TeamName } from "../../../components/team-name"
import { gamesText, laneName } from "../../../lib/feed-words"
import type { FeedHero } from "../../../lib/game-feed"
import { heroLine, type HeroLine, type HeroRecord } from "../../../lib/hero-model"
import { heroTier } from "../../../lib/hero-tiers"
import { heroPlayers } from "../../../lib/hero-page-model"
import { wikiSlugsQuery } from "../../../lib/reference-api"
import { ENOUGH_FOR_SHARE, shareText } from "../../../lib/shares"
import { statsHref } from "../../../lib/statistics-routes"
import { wikiEntryUrl } from "../../../lib/wiki-links"
import { wonTone, type Figure } from "./figure-table"
import { figures, heroMvps, HEADS, type Column } from "./hero-figures"
import { HeroPortrait } from "./hero-portrait"
import { HeroTierTip } from "./hero-tier-tip"
import type { StatsData } from "./stats-data"
import "./hero-peek.css"

/** The Wiki's own mark, beside the way to it. */
const WIKI_MARK = new URL("images/mole-logo-v4.png", `${WIKI_URL.replace(/\/$/, "")}/`).href

/** Players named under the figures. */
const PLAYERS = 3

/**
 * The hero's face, its name and the lanes it was played in, each its games, opening them. A lane is its mark, its name
 * told when pointed at; on a phone, where nothing is pointed at, the name stands beside the mark.
 */
function PeekHead({ data, line }: { data: StatsData; line: HeroLine }) {
  const { text, languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const { view, period } = data
  const { hero } = line
  const tier = heroTier(line, data.counted)
  return (
    <div className="tn-hero-peek-head">
      <span className="tn-hero-peek-art">
        <HeroPortrait hero={hero} />
      </span>
      <span className="tn-hero-peek-name">
        <b>{hero.name}</b>
        {line.lanes.length > 0 && (
          <span className="tn-hero-peek-lanes">
            {line.lanes.map(({ lane, games }) => {
              const name = laneName(lane, text)
              const played = gamesText(games, text, languageTag)
              const link = (
                <Link
                  key={lane}
                  to={statsHref(view.id, { question: { pick: [hero], lane }, scope: period?.key })}
                  aria-label={`${name}: ${played}`}
                >
                  <HeroLaneIcon lane={lane} size={14} />
                  {compact && <span>{name}</span>}
                  {played}
                </Link>
              )
              return compact ? (
                link
              ) : (
                <Tip key={lane} label={name} cut>
                  {link}
                </Tip>
              )
            })}
          </span>
        )}
      </span>
      {tier && <HeroTierTip reading={tier} size={26} />}
    </div>
  )
}

/** A figure of the card: its name over it, the number, what it counts under it; it opens the games it counts. */
function PeekFigure({ name, figure }: { name: string; figure: Figure }) {
  const { main, under, tone, said, to } = figure
  return (
    <div className="tn-hero-peek-figure" data-tone={tone}>
      <dt>{name}</dt>
      <dd>
        <Tip label={said}>
          <b>{to ? <Link to={to}>{main}</Link> : main}</b>
        </Tip>
        {under && <small>{under}</small>}
      </dd>
    </div>
  )
}

/** The players who played the hero most: their team, their games with it and the share of them they won. */
function PeekPlayers({ data, record }: { data: StatsData; record: HeroRecord }) {
  const { text, languageTag } = useStreamLocale()
  const rows = heroPlayers(record).slice(0, PLAYERS)
  if (!rows.length) return null
  const { players, teams } = data.view.content
  return (
    <section className="tn-hero-peek-players">
      <h4>{text("Ai chơi nhiều nhất", "Played most by")}</h4>
      <ul>
        {rows.map((row) => {
          const team = row.teamId ? teams[row.teamId] : undefined
          const name = players[row.playerId]?.nickname ?? text("Tuyển thủ", "Player")
          const losses = row.games - row.wins
          const played = gamesText(row.games, text, languageTag)
          const tally = text(`thắng ${row.wins}, thua ${losses}`, `won ${row.wins}, lost ${losses}`)
          const share = row.games >= ENOUGH_FOR_SHARE ? shareText(row.wins, row.games) : null
          return (
            <li key={row.playerId}>
              <Link
                to={statsHref(data.view.id, {
                  question: { pick: [record.hero], player: row.playerId },
                  scope: data.period?.key,
                })}
                aria-label={`${name}: ${played}, ${tally}`}
              >
                <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={team?.shortName || name} />
                <span className="tn-hero-peek-who">
                  <b>{name}</b>
                  <small>
                    <TeamName team={team} bare />
                  </small>
                </span>
                <span className="tn-hero-peek-games">{played}</span>
                <Tip label={tally} disabled={!share}>
                  <span className="tn-hero-peek-won" data-tone={share ? wonTone(row.wins, losses) : undefined}>
                    {share ?? tally}
                  </span>
                </Tip>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * A hero at a glance: its picture, name and lanes; how often it was there, picked and banned and how often it won,
 * each number over the games it counts; the players who played it most; then the ways on to its page here and on the
 * Wiki. Every number opens the games it counts.
 */
export function HeroPeek({ data, hero }: { data: StatsData; hero: FeedHero }) {
  const { text, languageTag } = useStreamLocale()
  const record = data.records.get(hero.key) ?? { hero, picks: [], bans: [] }
  const line = heroLine(record)
  const slugs = useQuery(wikiSlugsQuery)
  const mvps = heroMvps(data.feed.games).get(hero.key) ?? 0
  // The card is narrow: the win rate stands over the games it was picked in, its record in its tip.
  const all = figures(data, line, mvps, true, text, languageTag)
  // Where no game shows its bans, presence and bans would say nothing.
  const wanted: Column[] = data.counted.shown > 0 ? ["presence", "picks", "bans"] : ["picks"]
  const columns: Column[] = line.picks > 0 ? [...wanted, "wins"] : wanted
  const wiki = hero.id ?? hero.code
  return (
    <div className="tn-hero-peek">
      <PeekHead data={data} line={line} />
      <dl className="tn-hero-peek-figures" data-count={columns.length}>
        {columns.map((column) => (
          <PeekFigure key={column} name={text(...HEADS[column].name)} figure={all[column]} />
        ))}
      </dl>
      <PeekPlayers data={data} record={record} />
      <div className="tn-hero-peek-foot" data-sheet-foot>
        <Link to={statsHref(data.view.id, { hero, scope: data.period?.key })}>
          {text("Xem tướng", "Open hero")}
          <StreamIcon name="arrow" size={14} />
        </Link>
        {wiki && (
          <a
            href={wikiEntryUrl(WIKI_URL, "heroes", { id: wiki, code: hero.code ?? "" }, languageTag, slugs.data)}
            target="_blank"
            rel="noopener"
          >
            <img src={WIKI_MARK} alt="" width={18} height={18} />
            {text("Xem trên Wiki", "Open on the Wiki")}
            <StreamIcon name="external" size={13} />
          </a>
        )}
      </div>
    </div>
  )
}
