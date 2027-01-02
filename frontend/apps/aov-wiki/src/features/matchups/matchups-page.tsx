import { useEffect, type ReactNode } from "react"
import { Link, useNavigate, useParams } from "react-router"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { CatalogHeading } from "../../layout/catalog-heading"
import { buildHeroOf } from "../../lib/hero-forms"
import { matchupsPath } from "../../lib/matchup-address"
import { matchupMeta, notFoundMeta } from "../../lib/seo/page-meta"
import { usePageHead } from "../../lib/seo/use-page-head"
import { SECTION_NAMES } from "../../lib/wiki-sections"
import { HeroBoard } from "./hero-board"
import { HeroStage } from "./hero-stage"
import { HowCounted } from "./how-counted"
import { placedHeroes } from "./model/matchup-tiers"
import type { MatchupHero } from "./model/matchup-model"
import { SourceBar } from "./source-bar"
import { TierRanking } from "./tier-ranking"
import { MatchupsContext, useMatchups, type MatchupsData } from "./use-matchups"
import "./matchups-page.css"

/** The hero read last while the site is open, for the way back from the ranking. */
let lastRead: string | undefined

/** The two views of the page, each with an address of its own. */
function PageTabs({ data, hero }: { data: MatchupsData; hero?: MatchupHero }) {
  const text = useWikiText()
  const { href } = useWikiContext()
  const reading = hero?.code ?? lastRead ?? placedHeroes(data.model, "all")[0]!.hero.code
  const tab = (path: string, name: string, on: boolean) => (
    <Link to={href(path)} aria-current={on ? "page" : undefined}>
      {name}
    </Link>
  )
  return (
    <div className="wiki-matchups-tabs">
      <nav className="open-tabs" aria-label={text(...SECTION_NAMES.matchups!)}>
        {tab(matchupsPath(), text("Thứ hạng", "Tier list"), !hero)}
        {tab(matchupsPath(reading), text("Khắc chế", "Counters"), !!hero)}
      </nav>
      <HowCounted />
    </div>
  )
}

/** The heroes on one side, one of them read on the other. */
function CounterView({ hero }: { hero: MatchupHero }) {
  return (
    <div className="wiki-matchups-duel">
      <HeroBoard current={hero.code} />
      <div>
        <SourceBar view="pairs" />
        <HeroStage key={hero.code} hero={hero} />
      </div>
    </div>
  )
}

/**
 * How heroes stand to each other (ADR-099): how strong each is now, a line for each step of the tiers, and, at an
 * address of its own for every hero, who beats it, whom it beats and what answers it.
 */
export function MatchupsPage() {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const navigate = useNavigate()
  const { heroCode } = useParams()
  const { data, heroes, failed, retry } = useMatchups()
  const listed = heroCode && heroes ? buildHeroOf(heroes, heroCode) : undefined
  const hero = listed && data?.model.heroes.get(listed.code)
  const code = hero?.code
  const missing = !!heroCode && !!data && !hero

  usePageHead(
    hero && listed
      ? matchupMeta(listed, locale)
      : missing
        ? notFoundMeta(locale, matchupsPath(heroCode), "matchups")
        : null,
  )
  useEffect(() => {
    if (!code) return
    lastRead = code
    // A hero named by id, by an earlier code or by the code of the hero holding it moves to the address of its code.
    if (heroCode !== code)
      void navigate({ pathname: matchupsPath(code), search: window.location.search }, { replace: true })
  }, [code, heroCode, navigate])

  const page = (children: ReactNode) => (
    <div className="wiki-matchups">
      <CatalogHeading title={text(...SECTION_NAMES.matchups!)} />
      {children}
    </div>
  )
  if (failed)
    return page(
      <div className="wiki-matchups-state wiki-mascot-state" role="status">
        <h2>{text("Chưa tải được số liệu", "Could not load the figures")}</h2>
        <button type="button" onClick={retry}>
          {text("Thử lại", "Retry")}
        </button>
      </div>,
    )
  if (!data)
    return page(
      <div className="wiki-matchups-waiting" role="status">
        <span className="sr-only">{text("Đang tải…", "Loading…")}</span>
        <span className="wiki-skeleton wiki-matchups-waiting-bar" />
        <span className="wiki-skeleton wiki-matchups-waiting-bar" />
        <span className="wiki-skeleton wiki-matchups-waiting-bar" />
      </div>,
    )
  return page(
    <MatchupsContext value={data}>
      <PageTabs data={data} hero={hero} />
      {hero ? <CounterView hero={hero} /> : missing ? <UnknownHero /> : <TierRanking />}
    </MatchupsContext>,
  )
}

function UnknownHero() {
  const text = useWikiText()
  return (
    <div className="wiki-matchups-state wiki-mascot-state" role="status">
      <h2>{text("Chưa có số liệu của tướng này", "No figures for this hero yet")}</h2>
    </div>
  )
}
