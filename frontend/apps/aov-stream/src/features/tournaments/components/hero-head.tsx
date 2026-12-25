import { useMemo } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { GoLink } from "../../../components/go-link"
import { Stage } from "../../../components/stage"
import { useStreamLocale } from "../../../components/stream-locale"
import { WIKI_URL } from "../../../components/stream-shell"
import { gamesText, laneName } from "../../../lib/feed-words"
import { heroLine, laneCounts, type HeroRecord } from "../../../lib/hero-model"
import { heroTier } from "../../../lib/hero-tiers"
import { verdict, type HeroFate } from "../../../lib/hero-page-model"
import { wikiSlugsQuery } from "../../../lib/reference-api"
import { statsHref } from "../../../lib/statistics-routes"
import { wikiEntryUrl } from "../../../lib/wiki-links"
import type { Figure } from "./figure-table"
import { DID, HEADS, WANTED, figures, heroMvps, type Column } from "./hero-figures"
import { HeroPortrait } from "./hero-portrait"
import { HeroTierTip } from "./hero-tier-tip"
import type { StatsData } from "./stats-data"
import { Tip } from "../../../components/stream-tip"
import "./hero-head.css"

type Props = { data: StatsData; record: HeroRecord; fate: HeroFate }

/** Where the numbers of a hero lead: the games it was picked and banned in, and of those picked the won and the lost. */
function waysOf({ view, period }: StatsData, { hero }: HeroRecord) {
  const scope = period?.key
  const asked = (won: boolean) => statsHref(view.id, { question: { pick: [hero], won }, scope })
  return {
    picks: statsHref(view.id, { hero, list: "picks", scope }),
    bans: statsHref(view.id, { hero, list: "bans", scope }),
    won: asked(true),
    lost: asked(false),
  }
}

/** The lanes a hero was played in, the usual one first; each opens its games there. */
function Lanes({ data, record }: Omit<Props, "fate">) {
  const { text, languageTag } = useStreamLocale()
  const lanes = laneCounts(record.picks)
  if (!lanes.length) return null
  return (
    <ul className="tn-hh-lanes">
      {lanes.map(({ lane, games }) => (
        <li key={lane}>
          <Tip label={laneName(lane, text)}>
            <Link
              to={statsHref(data.view.id, { question: { pick: [record.hero], lane }, scope: data.period?.key })}
              aria-label={`${laneName(lane, text)}: ${gamesText(games, text, languageTag)}`}
            >
              <HeroLaneIcon lane={lane} size={15} />
              <span>{laneName(lane, text)}</span>
              <b>{games.toLocaleString(languageTag)}</b>
            </Link>
          </Tip>
        </li>
      ))}
    </ul>
  )
}

/** Words of a sentence that never part from the number beside them. */
const glued = (words: string) => words.replace(/^ | $/g, "\u00a0")

/** What became of the hero, in a sentence whose numbers open the games they count. */
function Verdict({ data, record, fate }: Props) {
  const { text, languageTag } = useStreamLocale()
  const to = waysOf(data, record)
  return (
    <p className="tn-hh-verdict">
      {verdict(fate, record.hero.name, text).map((part, index) =>
        typeof part === "string" ? (
          glued(part)
        ) : part.count > 0 ? (
          <Link key={index} to={to[part.of]}>
            {part.count.toLocaleString(languageTag)}
          </Link>
        ) : (
          <b key={index}>{part.count}</b>
        ),
      )}
    </p>
  )
}

/** A half of the figures under its title: each figure under its name, over the words that say what it counts. */
function Half({ title, columns, told }: { title: string; columns: Column[]; told: Record<Column, Figure> }) {
  const { text } = useStreamLocale()
  return (
    <section className="tn-hh-half" aria-label={title}>
      <h3>{title}</h3>
      <dl>
        {columns.map((column) => {
          const { main, under, tone, said, to } = told[column]
          const body = (
            <>
              <b>{main}</b>
              {under && <small>{under}</small>}
            </>
          )
          return (
            <div key={column} data-tone={tone}>
              <dt>{text(...HEADS[column].name)}</dt>
              <dd>
                <Tip label={said}>
                  {to ? (
                    <Link className="tn-hh-figure" to={to} aria-label={said}>
                      {body}
                    </Link>
                  ) : (
                    <span className="tn-hh-figure" tabIndex={0} aria-label={said}>
                      {body}
                    </span>
                  )}
                </Tip>
              </dd>
            </div>
          )
        })}
      </dl>
    </section>
  )
}

/**
 * What became of the hero, said as in the list of all heroes: how much the teams wanted it in the draft, then how it
 * did once picked. Its picks and bans open its own lists of games.
 */
function Halves({ data, record }: Omit<Props, "fate">) {
  const { text, languageTag } = useStreamLocale()
  const { games } = data.feed
  const line = useMemo(() => heroLine(record), [record])
  const mvps = useMemo(() => heroMvps(games), [games])
  const told = figures(data, line, mvps.get(record.hero.key) ?? 0, false, text, languageTag)
  const to = waysOf(data, record)
  told.picks.to = line.picks ? to.picks : null
  told.bans.to = line.bans ? to.bans : null
  const bans = data.counted.shown > 0
  return (
    <div className="tn-hh-halves">
      <Half
        title={text("Ưu tiên ở cấm chọn", "Wanted in the draft")}
        columns={WANTED.filter((column) => bans || column === "picks")}
        told={told}
      />
      {line.picks > 0 && (
        <Half
          title={text("Kết quả khi được chọn", "Once picked")}
          columns={DID.filter((column) => column !== "mvp" || mvps.size > 0)}
          told={told}
        />
      )}
    </div>
  )
}

/**
 * A hero on its stage: its name, which leads to the Wiki, the lanes it was played in, and what became of it in two
 * halves of figures (a sentence where nothing names it).
 */
export function HeroHead({ data, record, fate }: Props) {
  const { languageTag } = useStreamLocale()
  const { hero } = record
  const slugs = useQuery(wikiSlugsQuery)
  const tier = heroTier(heroLine(record), data.counted)
  return (
    <Stage tint={hero.name} lights={[{ src: hero.iconUrl, at: "left" }]} shaded className="tn-hh">
      <span className="tn-hh-art">
        <HeroPortrait hero={hero} />
      </span>
      <div className="tn-hh-name">
        <h2>
          {hero.code ? (
            <GoLink
              to={wikiEntryUrl(
                WIKI_URL,
                "heroes",
                { id: hero.id ?? hero.code, code: hero.code },
                languageTag,
                slugs.data,
              )}
            >
              {hero.name}
            </GoLink>
          ) : (
            hero.name
          )}
          {tier && <HeroTierTip reading={tier} size={26} />}
        </h2>
        <Lanes data={data} record={record} />
      </div>
      {fate.present > 0 ? <Halves data={data} record={record} /> : <Verdict data={data} record={record} fate={fate} />}
    </Stage>
  )
}
