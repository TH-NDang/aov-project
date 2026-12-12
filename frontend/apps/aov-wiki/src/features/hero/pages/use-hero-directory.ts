import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import { useSearchParams } from "react-router"
import { useWikiContext, wikiText } from "../../../context/wiki-context"
import {
  heroCatalogQuery,
  heroPricesQuery,
  heroRankingBoardQuery,
  heroReleasesQuery,
  type HeroListItem,
} from "../../../lib/hero-api"
import type { Release } from "../../../lib/skin-release"
import {
  HERO_CHANGE,
  HERO_DIFFICULTIES,
  HERO_POSITIONS,
  HERO_ROLES,
  selectedHeroFilters,
  type HeroDifficulty,
} from "../../../lib/hero-classifications"
import { formsTogether, libraryHeroes } from "../../../lib/hero-forms"
import { usePublishedChanges } from "../../../lib/wiki-patch-changes"
import { DIFFICULTY_BAND_WORDS } from "@aov/ui/lib/hero-difficulty"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import {
  heroDifficultyBand,
  heroPriceIn,
  heroRuns,
  heroSortOf,
  type HeroPrice,
  type HeroSort,
  type HeroStanding,
} from "../../../lib/hero-order"

/** The difficulty ratings of the hero profile are on the game's ten-point scale. */
const DIFFICULTY_MAXIMUM = 10

const FILTER_KEYS = ["role", "position", "difficulty", "changed"] as const

function optionCounts<Value extends string>(
  values: readonly Value[],
  heroes: readonly HeroListItem[],
  valuesOf: (hero: HeroListItem) => readonly string[],
) {
  return new Map(values.map((value) => [value, heroes.filter((hero) => valuesOf(hero).includes(value)).length]))
}

/**
 * The runs of the library with a hero's forms next to each other inside a run, where the first of them stands, except in
 * the orders that rank heroes by strength: there each form keeps its own place.
 */
function keptTogether(heroes: readonly HeroListItem[], sort: HeroSort, options: Parameters<typeof heroRuns>[2]) {
  const runs = heroRuns(heroes, sort, options)
  if (sort === "tier" || sort === "winRate") return runs
  return runs.map((run) => ({ ...run, heroes: formsTogether(run.heroes) }))
}

/**
 * Everything the hero library reads from the address and the data: the filters, the order, the runs the grid draws and
 * how many heroes each choice would show. Finding a hero by name is the header search's job.
 */
export function useHeroDirectory() {
  const scope = useWikiContext()
  const { locale } = scope
  const query = useQuery(heroCatalogQuery(scope))
  const board = useQuery(heroRankingBoardQuery(scope.region))
  const shop = useQuery(heroPricesQuery(scope.region))
  const dated = useQuery(heroReleasesQuery(scope.region))
  const changes = usePublishedChanges("HERO")
  const [searchParams, setSearchParams] = useSearchParams()
  // Each form of a hero that holds forms stands as a hero of its own, next to the other forms (owner 11/12/2026).
  const heroes = useMemo(() => libraryHeroes(query.data?.items ?? []), [query.data])

  // ---- Filters ----
  const roles = selectedHeroFilters(searchParams.get("role"), HERO_ROLES)
  const positions = selectedHeroFilters(searchParams.get("position"), HERO_POSITIONS)
  const difficulties = selectedHeroFilters(searchParams.get("difficulty"), HERO_DIFFICULTIES)
  const changedOnly = selectedHeroFilters(searchParams.get("changed"), HERO_CHANGE)
  // A change is recorded on a hero or on one of its forms (ADR-024).
  const changedIds = useMemo(() => new Set([...changes.subjects.values()].map(({ id }) => id)), [changes.subjects])
  const bandOf = (hero: HeroListItem) =>
    heroDifficultyBand(hero, DIFFICULTY_MAXIMUM)?.toUpperCase() as HeroDifficulty | undefined
  const isChanged = (hero: HeroListItem) =>
    changedIds.has(hero.id) ||
    (!!hero.holderId && changedIds.has(hero.holderId)) ||
    (hero.forms ?? []).some((form) => changedIds.has(form.id))

  const matches = {
    role: (hero: HeroListItem) => !roles.length || roles.some((role) => hero.roles.includes(role)),
    position: (hero: HeroListItem) =>
      !positions.length || positions.some((position) => hero.positions?.includes(position)),
    difficulty: (hero: HeroListItem) => !difficulties.length || difficulties.some((band) => bandOf(hero) === band),
    changed: (hero: HeroListItem) => !changedOnly.length || isChanged(hero),
  }
  type Matcher = keyof typeof matches
  const keptBy = (hero: HeroListItem, skip?: Matcher) =>
    (Object.keys(matches) as Matcher[]).every((key) => key === skip || matches[key](hero))
  const hasFilters = roles.length + positions.length + difficulties.length + changedOnly.length > 0

  // ---- Order ----
  const standings = useMemo(() => {
    const ranked = new Map<string, HeroStanding>(
      (board.data?.snapshot ? board.data.entries : []).map(({ heroId, tier, winRate, pickRate, banRate }) => [
        heroId,
        { tier, winRate, pickRate, banRate },
      ]),
    )
    // The game ranks each form of a hero that holds forms, not the hero: its card takes the default form's place.
    for (const hero of heroes) {
      const form = (hero.forms ?? []).find((candidate) => ranked.has(candidate.id))
      if (!ranked.has(hero.id) && form) ranked.set(hero.id, ranked.get(form.id)!)
    }
    return ranked
  }, [board.data, heroes])
  const prices = useMemo(() => {
    const priced = new Map<string, HeroPrice>((shop.data?.prices ?? []).map((entry) => [entry.heroId, entry]))
    // A hero that holds forms is sold as one: a form without a price of its own shows its hero's.
    for (const hero of heroes) {
      const shared = hero.holderId && priced.get(hero.holderId)
      if (!priced.has(hero.id) && shared) priced.set(hero.id, shared)
    }
    return priced
  }, [shop.data, heroes])
  const releases = useMemo(() => {
    const known = new Map<string, Release>((dated.data?.releases ?? []).map((entry) => [entry.heroId, entry]))
    // A hero that holds forms came out with its first form; each form keeps its own day (ADR-053).
    for (const hero of heroes) {
      const first = (hero.forms ?? [])
        .map((form) => known.get(form.id))
        .filter((release): release is Release => !!release)
        .sort((a, b) => a.releasedOn.localeCompare(b.releasedOn))[0]
      if (!known.has(hero.id) && first) known.set(hero.id, first)
    }
    return known
  }, [dated.data, heroes])
  const sorts = useMemo(() => {
    const list: HeroSort[] = ["name"]
    if (heroes.some((hero) => typeof hero.difficulty === "number")) list.push("difficulty")
    if ([...standings.values()].some((standing) => standing.tier)) list.push("tier")
    if ([...standings.values()].some((standing) => typeof standing.winRate === "number")) list.push("winRate")
    for (const currency of ["gold", "voucher"] as const)
      if (heroes.some((hero) => heroPriceIn(prices.get(hero.id), currency) !== null)) list.push(currency)
    if (heroes.some((hero) => releases.has(hero.id))) list.push("release")
    return list
  }, [heroes, standings, prices, releases])
  const requested = heroSortOf(searchParams.get("sort"))
  const sort = sorts.includes(requested) ? requested : "name"
  const runs = useMemo(
    () =>
      keptTogether(heroes, sort, {
        standings,
        difficultyMaximum: DIFFICULTY_MAXIMUM,
        bandLabel: (band) => wikiText(locale, ...DIFFICULTY_BAND_WORDS[band]),
        unplaced: wikiText(locale, "Chưa có", "Not rated"),
        locale,
        prices,
        priceWords: {
          NOT_OPEN: wikiText(locale, "Chưa mở bán", "Not on sale"),
          COMING_SOON: wikiText(locale, "Sắp ra mắt", "Coming soon"),
          unpriced: wikiText(locale, "Chưa có giá", "No price"),
        },
        formatAmount: formatGameNumber,
        releases,
        undated: wikiText(locale, "Chưa rõ ngày", "No date yet"),
      }),
    [heroes, sort, standings, prices, releases, locale],
  )

  const roleKey = searchParams.get("role") ?? ""
  const positionKey = searchParams.get("position") ?? ""
  const difficultyKey = searchParams.get("difficulty") ?? ""
  const changedKey = searchParams.get("changed") ?? ""
  // Kept as the same list while the filters and the order stay the same, so the grid is not drawn again.
  const visibleHeroes = useMemo(
    () => runs.flatMap((run) => run.heroes).filter((hero) => keptBy(hero)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the matchers read only these keys and the change set
    [runs, roleKey, positionKey, difficultyKey, changedKey, changedIds],
  )

  // What each choice would show: the heroes that every other filter keeps.
  const counts = {
    position: optionCounts(
      HERO_POSITIONS.map((option) => option.value),
      heroes.filter((hero) => keptBy(hero, "position")),
      (hero) => hero.positions ?? [],
    ),
    role: optionCounts(
      HERO_ROLES.map((option) => option.value),
      heroes.filter((hero) => keptBy(hero, "role")),
      (hero) => hero.roles,
    ),
    difficulty: optionCounts(
      HERO_DIFFICULTIES.map((option) => option.value),
      heroes.filter((hero) => keptBy(hero, "difficulty")),
      (hero) => [bandOf(hero) ?? ""],
    ),
    changed: new Map([
      ["CHANGED" as const, heroes.filter((hero) => keptBy(hero, "changed") && isChanged(hero)).length],
    ]),
  }

  // ---- Changes to the address ----
  function toggleFilter<Value extends string>(
    key: "role" | "position" | "difficulty" | "changed",
    value: Value,
    selected: readonly Value[],
  ) {
    const values = selected.includes(value) ? selected.filter((current) => current !== value) : [...selected, value]
    const next = new URLSearchParams(searchParams)
    if (values.length) next.set(key, values.sort().join(","))
    else next.delete(key)
    setSearchParams(next)
  }

  function clearFilters(keys: readonly string[] = FILTER_KEYS) {
    const next = new URLSearchParams(searchParams)
    for (const key of keys) next.delete(key)
    setSearchParams(next)
  }

  function setSort(value: HeroSort) {
    const next = new URLSearchParams(searchParams)
    if (value === "name") next.delete("sort")
    else next.set("sort", value)
    setSearchParams(next, { replace: true })
  }

  return {
    query,
    changes,
    heroes,
    hasFilters,
    selected: { roles, positions, difficulties, changedOnly },
    counts,
    hasDifficulty: sorts.includes("difficulty"),
    hasChanges: changedIds.size > 0,
    sorts,
    sort,
    setSort,
    runs,
    standings,
    prices,
    releases,
    visibleHeroes,
    toggleFilter,
    clearFilters,
    filterCount: roles.length + positions.length + difficulties.length + changedOnly.length,
  }
}
