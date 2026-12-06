import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { WIKI_URL } from "../../../components/stream-shell"
import { Tip } from "../../../components/stream-tip"
import { gamesText, laneName } from "../../../lib/feed-words"
import type { FeedHero } from "../../../lib/game-feed"
import { heroLine, lineFate } from "../../../lib/hero-model"
import { wikiSlugsQuery } from "../../../lib/reference-api"
import { shareOrGames } from "../../../lib/shares"
import { statsHref } from "../../../lib/statistics-routes"
import { wikiEntryUrl } from "../../../lib/wiki-links"
import { FateBar } from "./fate-bar"
import { HeroPortrait } from "./hero-portrait"
import type { StatsData } from "./stats-data"
import "./hero-peek.css"

/** The Wiki's own mark, beside the way to it. */
const WIKI_MARK = new URL("images/mole-logo-v4.png", `${WIKI_URL.replace(/\/$/, "")}/`).href

/**
 * A hero at a glance: its picture, name and lanes, what became of it as a bar, its presence, picks and bans, and the
 * ways on to its page here and on the Wiki. Every number opens the games it counts. A lane is its mark, its name told
 * when pointed at; on a phone, where nothing is pointed at, the name stands beside the mark.
 */
export function HeroPeek({ data, hero }: { data: StatsData; hero: FeedHero }) {
  const { text, languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const slugs = useQuery(wikiSlugsQuery)
  const { view, period, counted } = data
  const scope = period?.key
  const line = heroLine(data.records.get(hero.key) ?? { hero, picks: [], bans: [] })
  const number = (count: number) => count.toLocaleString(languageTag)
  const asked = (won: boolean) => statsHref(view.id, { question: { pick: [hero], won }, scope })
  const ways = {
    picks: statsHref(view.id, { hero, list: "picks", scope }),
    bans: statsHref(view.id, { hero, list: "bans", scope }),
  }
  const [won, lost, banned] = [line.wins, line.losses, line.bans].map((count) => gamesText(count, text, languageTag))
  const wiki = hero.id ?? hero.code
  return (
    <div className="tn-hero-peek">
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
                const link = (
                  <Link
                    key={lane}
                    to={statsHref(view.id, { question: { pick: [hero], lane }, scope })}
                    aria-label={`${name}: ${gamesText(games, text, languageTag)}`}
                  >
                    <HeroLaneIcon lane={lane} size={14} />
                    {compact && <span>{name}</span>}
                    {number(games)}
                  </Link>
                )
                return compact ? (
                  link
                ) : (
                  <Tip key={lane} label={name}>
                    {link}
                  </Tip>
                )
              })}
            </span>
          )}
        </span>
      </div>
      <div className="tn-hero-peek-fate">
        <FateBar
          fate={lineFate(line, counted)}
          numbers
          links={{
            won: { to: asked(true), label: text(`${won} thắng`, `Won ${won}`) },
            lost: { to: asked(false), label: text(`${lost} thua`, `Lost ${lost}`) },
            banned: { to: ways.bans, label: text(`${banned} bị cấm`, `Banned in ${banned}`) },
          }}
        />
      </div>
      <dl className="tn-hero-peek-figures">
        {counted.shown > 0 && (
          <div>
            <dt>{text("Có mặt", "Presence")}</dt>
            <dd>{shareOrGames(line.seen, counted.shown, text, languageTag)}</dd>
          </div>
        )}
        <div>
          <dt>{text("Chọn", "Picked")}</dt>
          <dd>
            {line.picks > 0 ? <Link to={ways.picks}>{number(line.picks)}</Link> : number(line.picks)}
            {line.wins + line.losses > 0 && (
              <small>
                {" · "}
                {text(`thắng ${number(line.wins)}`, `won ${number(line.wins)}`)}
              </small>
            )}
          </dd>
        </div>
        {counted.shown > 0 && (
          <div>
            <dt>{text("Cấm", "Banned")}</dt>
            <dd>{line.bans > 0 ? <Link to={ways.bans}>{number(line.bans)}</Link> : number(line.bans)}</dd>
          </div>
        )}
      </dl>
      <div className="tn-hero-peek-foot">
        <Link to={statsHref(view.id, { hero, scope })}>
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
