import { difficultyBand, difficultyLevel, type DifficultyBand } from "@aov/ui/lib/hero-difficulty"
import { newerRelease, type Release } from "./skin-release.ts"

/**
 * The orders the library can be read in. Tier and win rate need a confirmed ranking; difficulty needs the ratings; gold
 * and voucher need the market's prices; release needs the market's recorded release dates.
 */
export const HERO_SORTS = ["name", "difficulty", "tier", "winRate", "gold", "voucher", "release"] as const
export type HeroSort = (typeof HERO_SORTS)[number]

/** The two currencies a hero is bought with, which are also two orders of the library. */
export type HeroPriceCurrency = "gold" | "voucher"

/** What a hero costs in the market being read today. */
export interface HeroPrice {
  availability: "ON_SALE" | "NOT_OPEN" | "COMING_SOON" | "UNKNOWN"
  goldPrice: number | null
  voucherPrice: number | null
}

/** The amount of one currency a hero is bought with, or null when the shop does not sell it for that currency. */
export function heroPriceIn(price: HeroPrice | undefined, currency: HeroPriceCurrency) {
  if (!price || price.availability === "NOT_OPEN" || price.availability === "COMING_SOON") return null
  return (currency === "gold" ? price.goldPrice : price.voucherPrice) ?? null
}

export function heroSortOf(value: string | null): HeroSort {
  return HERO_SORTS.find((sort) => sort === value) ?? "name"
}

/** A hero's place in the latest confirmed ranking of its market. */
export interface HeroStanding {
  tier: string | null
  winRate: number | null
  pickRate: number | null
  banRate: number | null
}

/** What ordering needs from a hero. */
export interface OrderedHero {
  id: string
  code: string
  name: string
  difficulty?: number | null
}

/**
 * One run of the library: the heroes that share a letter, a tier, a difficulty or a price, behind an index card that
 * names it. `label` is null for a run that needs no card, such as the heroes ordered by win rate.
 */
export interface HeroRun<Hero> {
  key: string
  label: string | null
  /**
   * The kind of label the card draws: one big letter, a short word, an amount beside its currency's picture, or a year
   * under a calendar.
   */
  labelKind: "letter" | "word" | "price" | "year"
  /** The currency of a price run's amount. */
  currency?: HeroPriceCurrency
  heroes: Hero[]
}

/** Tiers from the strongest. A tier outside this list sorts after it, in alphabetical order. */
const TIER_ORDER = ["SS", "S+", "S", "S-", "A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D"]

function tierRank(tier: string | null | undefined) {
  if (!tier) return Number.POSITIVE_INFINITY
  const upper = tier.trim().toUpperCase()
  const index = TIER_ORDER.indexOf(upper)
  if (index >= 0) return index
  // Tiers written T0, T1… read from the strongest too.
  const numbered = /^T(\d+)$/.exec(upper)
  return numbered ? TIER_ORDER.length + Number(numbered[1]) : TIER_ORDER.length + 100
}

/**
 * The letter a name files under: its first letter without accents, the crossed d filed with D, so a reader finds a hero
 * under the letter of the name they see. Anything but a letter files under "#".
 */
export function heroNameLetter(name: string) {
  const first = name.trim().charAt(0).normalize("NFD").replace(/\p{M}/gu, "").replace(/[đĐ]/u, "D").toUpperCase()
  return /^\p{L}$/u.test(first) ? first : "#"
}

/** Names in the reader's language order, filed by their letter first so the runs and the order agree. */
function nameOrder(locale: string) {
  const collator = new Intl.Collator(locale, { sensitivity: "base", numeric: true })
  return (a: OrderedHero, b: OrderedHero) =>
    heroNameLetter(a.name).localeCompare(heroNameLetter(b.name)) || collator.compare(a.name, b.name)
}

/** The difficulty band of a hero rated on a scale of `maximum`, or undefined when it has no rating. */
export function heroDifficultyBand(hero: OrderedHero, maximum: number): DifficultyBand | undefined {
  return typeof hero.difficulty === "number" ? difficultyBand(difficultyLevel(hero.difficulty, maximum)) : undefined
}

function runsBy<Hero extends OrderedHero>(
  heroes: readonly Hero[],
  keyOf: (hero: Hero) => string,
  labelOf: (key: string) => string | null,
  labelKind: HeroRun<Hero>["labelKind"],
) {
  const runs: HeroRun<Hero>[] = []
  for (const hero of heroes) {
    const key = keyOf(hero)
    const last = runs.at(-1)
    if (last?.key === key) last.heroes.push(hero)
    else runs.push({ key, label: labelOf(key), labelKind, heroes: [hero] })
  }
  return runs
}

/** The words of the runs that close a list ordered by price: heroes not sold yet, and heroes with no known price. */
export interface HeroPriceWords {
  NOT_OPEN: string
  COMING_SOON: string
  unpriced: string
}

/**
 * The library in runs for one order. Heroes the order cannot place (no rating, no ranking) close the list in a run of
 * their own, labelled by `unplaced`. Names are ordered and filed as the reader sees them, not by their codes.
 */
export function heroRuns<Hero extends OrderedHero>(
  heroes: readonly Hero[],
  sort: HeroSort,
  options: {
    standings: ReadonlyMap<string, HeroStanding>
    difficultyMaximum: number
    bandLabel: (band: DifficultyBand) => string
    unplaced: string
    /** The reader's language, which orders the names. */
    locale: string
    /** Today's price of each hero, by hero id, for the two price orders. */
    prices?: ReadonlyMap<string, HeroPrice>
    priceWords?: HeroPriceWords
    /** How an amount is written on its run's card. */
    formatAmount?: (amount: number) => string
    /** When each hero came out in the market being read, by hero id, for the release order. */
    releases?: ReadonlyMap<string, Release>
    /** The label of the run of heroes with no recorded release, which closes the release order. */
    undated?: string
  },
): HeroRun<Hero>[] {
  const byName = nameOrder(options.locale)
  const alphabetical = [...heroes].sort(byName)
  if (sort === "name")
    return runsBy(
      alphabetical,
      (hero) => heroNameLetter(hero.name),
      (key) => key,
      "letter",
    )

  if (sort === "gold" || sort === "voucher") return priceRuns(alphabetical, sort, byName, options)

  if (sort === "release") {
    // Newest first, a run for each year; a hero known only by its year closes its year, then the name decides.
    const release = (hero: Hero) => options.releases?.get(hero.id)
    const placed = alphabetical
      .filter((hero) => release(hero))
      .sort((a, b) => newerRelease(release(a)!, release(b)!) || byName(a, b))
    const runs = runsBy(
      placed,
      (hero) => release(hero)!.releasedOn.slice(0, 4),
      (key) => key,
      "year",
    )
    return withUnplaced(
      runs,
      alphabetical.filter((hero) => !release(hero)),
      options.undated ?? options.unplaced,
    )
  }

  if (sort === "difficulty") {
    const band = (hero: Hero) => heroDifficultyBand(hero, options.difficultyMaximum)
    const order: DifficultyBand[] = ["easy", "medium", "hard"]
    const placed = alphabetical
      .filter((hero) => band(hero))
      .sort((a, b) => (a.difficulty ?? 0) - (b.difficulty ?? 0) || byName(a, b))
    const runs = runsBy(
      placed.sort((a, b) => order.indexOf(band(a)!) - order.indexOf(band(b)!)),
      (hero) => band(hero)!,
      (key) => options.bandLabel(key as DifficultyBand),
      "word",
    )
    return withUnplaced(
      runs,
      alphabetical.filter((hero) => !band(hero)),
      options.unplaced,
    )
  }

  const standing = (hero: Hero) => options.standings.get(hero.id)
  if (sort === "tier") {
    const placed = alphabetical
      .filter((hero) => standing(hero)?.tier)
      .sort(
        (a, b) =>
          tierRank(standing(a)?.tier) - tierRank(standing(b)?.tier) ||
          (standing(b)?.winRate ?? 0) - (standing(a)?.winRate ?? 0) ||
          byName(a, b),
      )
    const runs = runsBy(
      placed,
      (hero) => standing(hero)!.tier!.trim().toUpperCase(),
      (key) => key,
      "letter",
    )
    return withUnplaced(
      runs,
      alphabetical.filter((hero) => !standing(hero)?.tier),
      options.unplaced,
    )
  }

  const placed = alphabetical
    .filter((hero) => typeof standing(hero)?.winRate === "number")
    .sort((a, b) => standing(b)!.winRate! - standing(a)!.winRate! || byName(a, b))
  const runs: HeroRun<Hero>[] = placed.length ? [{ key: "ranked", label: null, labelKind: "word", heroes: placed }] : []
  return withUnplaced(
    runs,
    alphabetical.filter((hero) => typeof standing(hero)?.winRate !== "number"),
    options.unplaced,
  )
}

/**
 * Heroes by what they cost in one currency, the cheapest first, a run for each amount behind a card that shows it. Within
 * an amount the other currency orders them, then the name. Heroes the shop does not sell yet close the list by their
 * state (not open, coming soon), and those with no known amount in the currency close it last.
 */
function priceRuns<Hero extends OrderedHero>(
  alphabetical: Hero[],
  currency: HeroPriceCurrency,
  byName: (a: Hero, b: Hero) => number,
  options: {
    prices?: ReadonlyMap<string, HeroPrice>
    priceWords?: HeroPriceWords
    formatAmount?: (amount: number) => string
    unplaced: string
  },
): HeroRun<Hero>[] {
  const price = (hero: Hero) => options.prices?.get(hero.id)
  const amount = (hero: Hero) => heroPriceIn(price(hero), currency)
  const other = (hero: Hero) => heroPriceIn(price(hero), currency === "gold" ? "voucher" : "gold")
  const formatAmount = options.formatAmount ?? String
  const placed = alphabetical
    .filter((hero) => amount(hero) !== null)
    .sort(
      (a, b) =>
        amount(a)! - amount(b)! ||
        (other(a) ?? Number.POSITIVE_INFINITY) - (other(b) ?? Number.POSITIVE_INFINITY) ||
        byName(a, b),
    )
  const runs: HeroRun<Hero>[] = []
  for (const hero of placed) {
    const value = amount(hero)!
    const last = runs.at(-1)
    if (last?.key === `price-${value}`) last.heroes.push(hero)
    else runs.push({ key: `price-${value}`, label: formatAmount(value), labelKind: "price", currency, heroes: [hero] })
  }
  const rest = alphabetical.filter((hero) => amount(hero) === null)
  for (const state of ["NOT_OPEN", "COMING_SOON"] as const) {
    const waiting = rest.filter((hero) => price(hero)?.availability === state)
    if (waiting.length)
      runs.push({ key: state, label: options.priceWords?.[state] ?? state, labelKind: "word", heroes: waiting })
  }
  const unpriced = rest.filter((hero) => !["NOT_OPEN", "COMING_SOON"].includes(price(hero)?.availability ?? ""))
  return withUnplaced(runs, unpriced, options.priceWords?.unpriced ?? options.unplaced)
}

function withUnplaced<Hero>(runs: HeroRun<Hero>[], unplaced: Hero[], label: string) {
  return unplaced.length ? [...runs, { key: "unplaced", label, labelKind: "word" as const, heroes: unplaced }] : runs
}
