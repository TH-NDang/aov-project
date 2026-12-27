import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useMemo, type ReactNode } from "react"
import { Link } from "react-router"
import { HeroTierMark } from "@aov/ui/components/hero-tier-mark"
import { useWikiContext, useWikiText } from "../context/wiki-context"
import {
  heroCatalogQuery,
  heroPricesQuery,
  heroRankingBoardQuery,
  heroReleasesQuery,
  type HeroDetail,
} from "../lib/hero-api"
import { heroPrices, heroReleases, heroStandings } from "../lib/hero-facts"
import { libraryHeroes } from "../lib/hero-forms"
import { newHeroKit } from "../lib/new-hero-kit"
import { changeSkillLabel } from "../lib/wiki-change-format"
import { HeroSummary } from "./hero-preview"
import { SkillIcon } from "./hero-skill-icon"
import { LookWay, type Look } from "./look-link"
import { WikiImage } from "./wiki-image"
import { WikiTip } from "./wiki-tip"
import "./hero-look.css"

/** A hero, or one of its forms, as a page that links to it knows it. */
export interface LookedHero {
  id: string
  name: string
  /** Its own page; none for a hero that has none yet. */
  page?: string
  /** Its splash art. */
  art?: string
  /** The hero as the page shows it, for its title and its kit, and for its roles while no list holds it. */
  detail?: HeroDetail
  /** The place of an ability on its page. */
  abilityPath?: (skillKey: string) => string
}

/** What a hero costs, when it came out and how it fares in ranked play today, from the lists the Wiki keeps of all. */
function useHeroFacts(id: string) {
  const scope = useWikiContext()
  const catalog = useQuery(heroCatalogQuery(scope)).data
  const board = useQuery(heroRankingBoardQuery(scope.region)).data
  const shop = useQuery(heroPricesQuery(scope.region)).data
  const dated = useQuery(heroReleasesQuery(scope.region)).data
  return useMemo(() => {
    const listed = catalog?.items ?? []
    const heroes = [...listed, ...libraryHeroes(listed)]
    return {
      hero: heroes.find((hero) => hero.id === id),
      standing: heroStandings(board, heroes).get(id),
      price: heroPrices(shop, heroes).get(id),
      release: heroReleases(dated, heroes).get(id),
    }
  }, [catalog, board, shop, dated, id])
}

function HeroTier({ id }: { id: string }) {
  const tier = useHeroFacts(id).standing?.tier
  return tier == null ? null : <HeroTierMark tier={tier} />
}

/** The kit in the order of the game, each skill's picture over its slot; a press goes to it on the hero's page. */
function Kit({ detail, abilityPath }: { detail: HeroDetail; abilityPath?: (skillKey: string) => string }) {
  const { locale } = useWikiContext()
  const text = useWikiText()
  const { slots } = newHeroKit(detail.content.skills?.skills ?? [])
  if (!slots.length) return null
  return (
    <ul className="wiki-look-kit" aria-label={text("Bộ chiêu", "Abilities")}>
      {slots.map(({ key, faces }) => {
        const skill = faces[0]!
        const coin = (
          <>
            <span className="wiki-look-coin">
              <SkillIcon hero={detail} skill={skill} locale={locale} />
            </span>
            <small>{changeSkillLabel(skill.skillKey, locale)}</small>
          </>
        )
        return (
          <li key={key}>
            <WikiTip title={faces.map(({ name }) => name).join(", ")}>
              {abilityPath ? <Link to={abilityPath(skill.skillKey)}>{coin}</Link> : <span>{coin}</span>}
            </WikiTip>
          </li>
        )
      })}
    </ul>
  )
}

function HeroLookBody({ hero, told }: { hero: LookedHero; told?: ReactNode }) {
  const facts = useHeroFacts(hero.id)
  const { detail } = hero
  const profile = detail?.content.profile
  const described = facts.hero ?? {
    roles: profile?.roles ?? [],
    positions: profile?.positions ?? [],
    difficulty: detail?.content.overviewRatings?.difficulty,
  }
  return (
    <>
      {hero.art && (
        <span className="wiki-look-art">
          <WikiImage frameWidth={384} src={hero.art} alt="" />
          {profile?.title && <span>{profile.title}</span>}
        </span>
      )}
      {told}
      <HeroSummary hero={described} standing={facts.standing} price={facts.price} release={facts.release} />
      {detail && <Kit detail={detail} abilityPath={hero.abilityPath} />}
    </>
  )
}

/**
 * The look of a hero: its art, what it is, what it costs, how it fares in ranked play and its kit, with the way to its
 * page. `told` is what the page around the link has to say of it, and `ways` go before the one to its page.
 */
export function useHeroLook() {
  const scope = useWikiContext()
  const text = useWikiText()
  const client = useQueryClient()
  return (hero: LookedHero, { told, ways }: { told?: ReactNode; ways?: ReactNode } = {}): Look => ({
    name: hero.name,
    mark: <HeroTier id={hero.id} />,
    body: <HeroLookBody hero={hero} told={told} />,
    ways: (ways || hero.page) && (
      <>
        {ways}
        {hero.page && <LookWay to={hero.page}>{text("Trang tướng", "Hero page")}</LookWay>}
      </>
    ),
    onNear: () => {
      void client.prefetchQuery(heroCatalogQuery(scope))
      void client.prefetchQuery(heroRankingBoardQuery(scope.region))
      void client.prefetchQuery(heroPricesQuery(scope.region))
      void client.prefetchQuery(heroReleasesQuery(scope.region))
    },
  })
}
