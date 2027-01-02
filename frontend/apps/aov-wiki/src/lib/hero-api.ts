import type { ItemNote, MachineDamage, MachinePlace, MadeBuild } from "@aov/ui/lib/machine-build"
import { queryOptions } from "@tanstack/react-query"
import type { MediaCredit } from "@aov/ui/lib/media-credit"
import type { SkillVariantKind } from "@aov/ui/lib/skill-kit"
import type { HeroPosition, HeroRole } from "./hero-classifications"
import { wikiCatalogParameters, wikiScopeKey, type WikiCatalogScope } from "./wiki-catalog"
import { FocalPoint } from "@aov/ui/lib/focal-point"
import type { HeroRankingReading } from "@aov/ui/lib/hero-ranking"
import type { HeroRankingMarkets, RankingSeries } from "./ranking-series"
import type { HeroKitIndex } from "@aov/ui/lib/build-fit"
import { wikiGet, wikiGetPages } from "./wiki-api"
import type { HeroNameIndex } from "./hero-names"
import type { HeroPrice } from "./hero-order"
import type { SkinAcquisitionMethod } from "./skin-api"
import type { Release } from "./skin-release"

/** Every query key of the hero feature; reads and invalidation both use these. */
export const heroKeys = {
  catalog: (scope: WikiCatalogScope) => ["wiki", "heroes", ...wikiScopeKey(scope)] as const,
  detail: (heroId: string, scope: WikiCatalogScope) => ["wiki", "hero", heroId, ...wikiScopeKey(scope)] as const,
  ranking: (heroId: string, region: string) => ["wiki", "hero-ranking", heroId, region] as const,
  rankings: (region: string) => ["wiki", "hero-rankings", region] as const,
  rankingSeries: (region: string) => ["wiki", "hero-ranking-series", region] as const,
  rankingMarkets: (heroId: string) => ["wiki", "hero-ranking-markets", heroId] as const,
  traits: (region: string) => ["wiki", "hero-traits", region] as const,
  stats: (region: string) => ["wiki", "hero-stats", region] as const,
  kits: (region: string) => ["wiki", "hero-kits", region] as const,
  builds: (heroCode: string, region: string) => ["wiki", "hero-builds", heroCode, region] as const,
  machineBuilds: (heroCode: string, scope: WikiCatalogScope) =>
    ["wiki", "hero-machine-builds", heroCode, ...wikiScopeKey(scope)] as const,
  shop: (heroId: string, region: string) => ["wiki", "hero-shop", heroId, region] as const,
  prices: (region: string) => ["wiki", "hero-prices", region] as const,
  names: (region: string) => ["wiki", "hero-names", region] as const,
  releases: (region: string) => ["wiki", "hero-releases", region] as const,
  skinFeatures: (heroId: string, region: string) => ["wiki", "skin-features", heroId, region] as const,
  artStates: ["wiki", "hero-art-states"] as const,
  history: (heroId: string, locale: string, region: string) =>
    ["wiki", "hero-history", heroId, locale, region] as const,
  statRules: ["wiki", "hero-stat-rules"] as const,
}

export interface HeroMedia {
  assetId: string
  semanticType: string
  currentVersion?: {
    versionId: string
    url: string
    focalPoint?: FocalPoint | null
    width?: number
    height?: number
    sources?: MediaCredit[]
  }
}

/** Set when the selected patch has no observation of the hero yet and its data comes from a later patch. */
export interface HeroLaterObservation {
  patchVariantId: string
  patchCode: string
}

/**
 * Set when the skills of an earlier patch than the one observed were worked back from the patch notes in between:
 * how many numbers were taken back, and how many changes the text could not take (ADR-016, 2026-12-02 addendum).
 */
export interface HeroDerivedSkillText {
  applied: number
  unapplied: number
  mechanics: number
}

export interface HeroListItem {
  unscopedBaseline?: boolean
  laterObservation?: HeroLaterObservation
  id: string
  code: string
  revisionId: string
  name: string
  actualLocale: string
  roles: HeroRole[]
  positions?: HeroPosition[]
  head?: HeroMedia
  portrait?: HeroMedia
  /** The difficulty of the hero profile's summary ratings, on the game's ten-point scale. */
  difficulty?: number | null
  /** The published forms of a hero that holds forms, default form first (ADR-024). */
  forms?: HeroListForm[]
  /**
   * Set by the client for a form that stands on its own in a list (the hero library): the hero that holds it, and the
   * page it opens, its place on that hero's page.
   */
  holderId?: string
  path?: string
  /** The form's place among its hero's forms, so lists keep them in the game's order. */
  formOrder?: number
  /** Codes a form had before (V111: flowborn-ad), kept so old links still find it. */
  formerCodes?: string[]
}

/** One form inside a hero's list entry: what the switcher and the library need without loading the form. */
export interface HeroListForm {
  unscopedBaseline?: boolean
  laterObservation?: HeroLaterObservation
  id: string
  code: string
  formKey: string
  /** Codes the form had before, as old links and published games still name it. */
  formerCodes?: string[]
  revisionId: string
  name: string
  actualLocale: string
  roles: HeroRole[]
  positions?: HeroPosition[]
  head?: HeroMedia
  portrait?: HeroMedia
}

/** Where a form sits when it is read on its own, so readers can be sent to the hero that holds it. */
export interface HeroFormParent {
  id: string
  code: string
  formKey: string
}

interface HeroContext {
  region: string
  requestedLocale: string
  patch: { id: string; code: string }
  ruleset: { id: string; code: string }
}

interface HeroPage {
  context: HeroContext
  page: { items: HeroListItem[]; totalElements: number }
}

export interface PublicSkill {
  skillKey: string
  /** The name of the variant's form, when the slot has several. */
  formKey?: string | null
  /**
   * The states of the skill: the picture it takes in each and, where an editor wrote them, why it turns into it and what it
   * does there. One without a picture is what the skill is the rest of the time, when it keeps its own.
   */
  stateIcons?: { assetId: string | null; label: string; condition?: string | null; effect?: string | null }[]
  name?: string | null
  description?: string | null
  /** A short plain text beside the description, written for readers new to the game; absent until an editor writes it. */
  summary?: string | null
  /** How this variant of a slot comes about, when an editor set it; otherwise it is read from the form names. */
  variantKind?: SkillVariantKind | null
  /** One line on when this variant applies, which the game itself never shows; absent until an editor writes it. */
  condition?: string | null
  kind: "PASSIVE" | "ACTIVE" | "OTHER"
  displayOrder: number
  effects?: {
    effectType: string
    metadata?: {
      sourceSlot?: string | number
      sourceHeroCode?: string
      reviewFlags?: { type?: string }[]
      heroReviewFlags?: { type?: string }[]
      tags?: string
      /** The game's cooldown line and, when it was read as one number, its seconds at the first rank. */
      cooldown?: { display?: string; value?: number | string | null }
      energyCost?: { display?: string }
      levelTable?: {
        column_labels?: string[]
        rows?: { label?: string; display_values?: (string | number | null)[] }[]
      }
    } | null
  }[]
}

export interface HeroDetail {
  unscopedBaseline?: boolean
  laterObservation?: HeroLaterObservation
  derivedSkillText?: HeroDerivedSkillText
  /** The latest patch up to the one read whose recorded changes the skill text does not hold yet. */
  skillTextBehind?: HeroLaterObservation
  id: string
  code: string
  revisionId: string
  context: HeroContext
  media: Partial<Record<"HEAD" | "PORTRAIT" | "SPLASH", HeroMedia>>
  skillMedia?: Record<string, HeroMedia>
  /** State pictures by asset ID, as listed under each skill's `stateIcons`. */
  skillStateMedia?: Record<string, HeroMedia>
  content: {
    profile?: {
      name: string
      roles: HeroRole[]
      positions?: HeroPosition[]
      title?: string | null
      summary?: string | null
      lore?: string | null
    }
    overviewRatings?: {
      scaleCode?: string | null
      survivability?: number | null
      attackDamage?: number | null
      skillEffects?: number | null
      difficulty?: number | null
    } | null
    skills?: { skills?: PublicSkill[] } | null
    combatStats?: {
      values?: {
        statKey: string
        baseValue: number | null
        percentValue?: number | null
        /** How much the stat rises with each hero level, when recorded. */
        growthPerLevel?: number | null
        unit?: string
      }[]
    } | null
  }
  /** Each published form of a hero that holds forms, with the same detail as a hero (ADR-024). */
  forms?: HeroFormDetail[]
  /** Set when this hero is a form of another hero. */
  parent?: HeroFormParent
}

export type HeroFormDetail = Omit<HeroDetail, "context" | "forms" | "parent"> & {
  formKey: string
  formerCodes?: string[]
  displayOrder: number
  actualLocale?: string
}

export interface HeroCatalog {
  context: HeroPage["context"]
  items: HeroListItem[]
}

/** Every published hero. The last answer is kept in the browser, so a returning reader sees the list at once. */
export const heroCatalogQuery = (scope: WikiCatalogScope) =>
  queryOptions({
    queryKey: heroKeys.catalog(scope),
    queryFn: async ({ signal }): Promise<HeroCatalog> => {
      const { first, items } = await wikiGetPages<HeroPage, HeroListItem>(
        "/heroes",
        wikiCatalogParameters(scope),
        signal,
        // The game has more heroes than one page holds, so the second page is asked for beside the first.
        { size: 100, items: (list) => list.page.items, total: (list) => list.page.totalElements, ahead: 1 },
      )
      return { context: first.context, items }
    },
    meta: { storedAnswer: "wiki-heroes@1" },
    staleTime: 60_000,
    retry: 1,
  })

export function heroDetailQuery(heroId: string, scope: WikiCatalogScope) {
  return queryOptions({
    queryKey: heroKeys.detail(heroId, scope),
    queryFn: ({ signal }) =>
      wikiGet<HeroDetail>(`/heroes/${encodeURIComponent(heroId)}?${wikiCatalogParameters(scope)}`, signal),
    staleTime: 60_000,
    retry: 1,
  })
}

/** The hero in the latest confirmed ranked snapshot of the game's boards (ADR-025, ADR-029). */
export type { HeroRankingReading }

/** Every hero that has each kit trait in a market, so a trait can list the other heroes that share it. */
export interface HeroTraitIndex {
  region: string
  traits: {
    code: string
    heroes: { id: string; code: string }[]
  }[]
}

export function heroRankingQuery(heroId: string, region: string) {
  return queryOptions({
    queryKey: heroKeys.ranking(heroId, region),
    queryFn: ({ signal }) =>
      wikiGet<HeroRankingReading>(
        `/heroes/${encodeURIComponent(heroId)}/ranking?region=${encodeURIComponent(region)}`,
        signal,
      ),
    staleTime: 300_000,
    retry: false,
  })
}

/** Every hero's place in the latest confirmed ranked snapshot of a market, for ordering the library. */
export interface HeroRankingBoard {
  snapshot: HeroRankingReading["snapshot"]
  entries: {
    heroId: string
    heroCode: string
    winRate: number | null
    pickRate: number | null
    banRate: number | null
  }[]
}

export function heroRankingBoardQuery(region: string) {
  return queryOptions({
    queryKey: heroKeys.rankings(region),
    queryFn: ({ signal }) => wikiGet<HeroRankingBoard>(`/hero-rankings?region=${encodeURIComponent(region)}`, signal),
    staleTime: 300_000,
    retry: false,
  })
}

/** How many weekly captures the ranked page reads: about a season, so its patches can be told apart. */
const RANKING_CAPTURES = "16"

/** A market's ranked board capture by capture (ADR-068), with every market that has one. */
export function rankingSeriesQuery(region: string) {
  return queryOptions({
    queryKey: heroKeys.rankingSeries(region),
    queryFn: ({ signal }) =>
      wikiGet<RankingSeries>(
        `/hero-ranking-series?${new URLSearchParams({ region, snapshots: RANKING_CAPTURES })}`,
        signal,
      ),
    staleTime: 300_000,
    retry: 1,
  })
}

/** One hero capture by capture in every market that lists it (ADR-068). */
export function heroRankingMarketsQuery(heroId: string) {
  return queryOptions({
    queryKey: heroKeys.rankingMarkets(heroId),
    queryFn: ({ signal }) =>
      wikiGet<HeroRankingMarkets>(
        `/heroes/${encodeURIComponent(heroId)}/ranking/series?${new URLSearchParams({ snapshots: RANKING_CAPTURES })}`,
        signal,
      ),
    staleTime: 300_000,
    retry: false,
  })
}

/** What every hero shares for a stat, whatever the patch: the level 1 value, the rise per level and the cap. */
export interface HeroStatRule {
  statKey: string
  unit: "POINT" | "PERCENT"
  baseValue: number | null
  percentValue: number | null
  growthPerLevel: number | null
  capValue: number | null
}

export function heroStatRulesQuery() {
  return queryOptions({
    queryKey: heroKeys.statRules,
    queryFn: ({ signal }) => wikiGet<HeroStatRule[]>("/hero-stat-rules", signal),
    staleTime: 300_000,
    retry: false,
  })
}

/** The level 1 stats of every hero and form of a market, so one hero's stats can be placed among the others. */
export interface HeroStatIndex {
  region: string
  heroes: {
    id: string
    code: string
    stats: {
      statKey: string
      baseValue: number | null
      percentValue: number | null
      growthPerLevel: number | null
      unit: string
    }[]
  }[]
}

export function heroStatIndexQuery(region: string) {
  return queryOptions({
    queryKey: heroKeys.stats(region),
    queryFn: ({ signal }) => wikiGet<HeroStatIndex>(`/hero-stats?region=${encodeURIComponent(region)}`, signal),
    staleTime: 300_000,
    retry: false,
  })
}

export function heroTraitIndexQuery(region: string) {
  return queryOptions({
    queryKey: heroKeys.traits(region),
    queryFn: ({ signal }) => wikiGet<HeroTraitIndex>(`/hero-traits?region=${encodeURIComponent(region)}`, signal),
    staleTime: 300_000,
    retry: false,
  })
}

/** What every hero's kit deals, for the warnings of the Build page (ADR-054). */
export function heroKitIndexQuery(region: string) {
  return queryOptions({
    queryKey: heroKeys.kits(region),
    queryFn: ({ signal }) => wikiGet<HeroKitIndex>(`/hero-kits?${new URLSearchParams({ region })}`, signal),
    staleTime: 300_000,
    retry: false,
    meta: { storedAnswer: "wiki-hero-kits@1" },
  })
}

export interface PublicBuild {
  contentKey: string
  positions: number[]
  items: { slot: number; itemId: string; code: string | null }[]
  enchantments: { slot: number; enchantmentId: string; code: string | null }[]
  arcanaPageId: string | null
  arcana: { arcanaId: string; code: string | null; quantity: number }[]
  arcanaPageUse: { builds: number; heroes: number } | null
  spellId: string | null
  spellCode: string | null
}

export interface BuildSource {
  captureId: string
  sourceKind: "PRO" | "HOT" | "SYSTEM"
  sourceLabel: string
  capturedAt: string
  sourceTimeZone: string
  patchCode: string | null
  result: "COLLECTED" | "NO_BUILDS" | "FAILED"
  builds: PublicBuild[]
}

export interface HeroBuildReading {
  heroId: string
  heroCode: string
  regionCode: string
  /** Every market whose newest captures hold a build of the hero, this one included. */
  markets?: string[]
  sources: BuildSource[]
}

/** Whether any market has a build of the hero: a source may have been read and found none. */
export const hasPublishedBuild = (reading: HeroBuildReading | undefined) =>
  !!reading?.markets?.length || !!reading?.sources.some((source) => source.builds.length > 0)

export function heroBuildsQuery(heroCode: string, region: string) {
  return queryOptions({
    queryKey: heroKeys.builds(heroCode, region),
    queryFn: ({ signal }) =>
      wikiGet<HeroBuildReading>(`/builds?${new URLSearchParams({ hero: heroCode, region })}`, signal),
    staleTime: 300000,
    retry: false,
  })
}

/** A build the machine made and an editor let through (ADR-103), its items in buying order. */
export interface PublicMachineBuild {
  damageKind: MachineDamage
  place: MachinePlace
  items: string[]
  made: MadeBuild
}

export interface HeroMachineBuilds {
  heroId: string
  heroCode: string
  /** None while the version being read has real builds of the hero, or no approved one of the machine. */
  run: { patchVariantId: string; patchCode: string; madeAt: string } | null
  /** What the items these builds name do at that version. */
  items: ItemNote[]
  builds: PublicMachineBuild[]
}

export function machineBuildsQuery(heroCode: string, scope: WikiCatalogScope) {
  const query = wikiCatalogParameters(scope)
  query.delete("locale")
  query.delete("includeUnscoped")
  query.set("hero", heroCode)
  return queryOptions({
    queryKey: heroKeys.machineBuilds(heroCode, scope),
    queryFn: ({ signal }) => wikiGet<HeroMachineBuilds>(`/machine-builds?${query}`, signal),
    staleTime: 300000,
    retry: false,
  })
}

export type SkinMethod = SkinAcquisitionMethod | "UNKNOWN"

export interface HeroShop {
  price: HeroPrice | null
  /** What the other markets ask for the hero; one with no recorded price is left out, never filled in (ADR-072). */
  otherMarkets?: { region: string; price: HeroPrice }[]
  skins: { skinKey: string; method: SkinMethod; voucherPrice: number | null; eventName: string | null }[]
}

/**
 * Today's price and skin acquisition. A past patch on the hero page changes only the abilities (ADR-016), and prices
 * were only recorded recently, so an older day would mostly show nothing.
 */
export function heroShopQuery(heroId: string, region: string) {
  return queryOptions({
    queryKey: heroKeys.shop(heroId, region),
    queryFn: ({ signal }) => wikiGet<HeroShop>(`/heroes/${heroId}/shop?${new URLSearchParams({ region })}`, signal),
    staleTime: 300000,
    retry: false,
  })
}

/** What every hero costs in a market today, for the library: one entry per hero that has a reviewed price. */
export interface HeroPriceIndex {
  region: string
  at: string
  prices: (HeroPrice & { heroId: string; capturedOn: string })[]
}

/** When each hero came out in a market (ADR-053); a hero with forms has one entry per form, by the form's id. */
export interface HeroReleaseIndex {
  region: string
  releases: (Release & { heroId: string })[]
}

/** One line of a skin's panel in the game; a line without a kind is a heading the game writes without a glyph. */
export interface SkinFeatureLine {
  kind?: string
  text: string
  /** The words another market's game shows, when the Wiki translated the line itself; absent for the game's own words. */
  translatedFrom?: string
}

/**
 * The lines of a hero's skin panels in a market, by skin (ADR-064). A skin without lines was checked and has no panel in
 * the game; one not recorded yet has no entry. A page says above the lines of one marked almost none that it has
 * almost no effects.
 */
export interface HeroSkinFeatures {
  region: string
  skins: { skinKey: string; lines: SkinFeatureLine[]; almostNone?: boolean }[]
}

export function heroSkinFeaturesQuery(heroId: string, region: string) {
  return queryOptions({
    queryKey: heroKeys.skinFeatures(heroId, region),
    queryFn: ({ signal }) =>
      wikiGet<HeroSkinFeatures>(`/heroes/${heroId}/skin-features?${new URLSearchParams({ region })}`, signal),
    staleTime: 300_000,
    retry: false,
  })
}

export function heroReleasesQuery(region: string) {
  return queryOptions({
    queryKey: heroKeys.releases(region),
    queryFn: ({ signal }) => wikiGet<HeroReleaseIndex>(`/hero-releases?${new URLSearchParams({ region })}`, signal),
    staleTime: 300_000,
    retry: false,
  })
}

/** One state of a look, such as the male or the female body of a hero (ADR-056). */
export interface HeroArtState {
  label: string
  image: HeroMedia
}

/** A hero's own look, or one skin's, that goes through two states or more, in the order lists show them. */
export interface HeroArtLook {
  heroId: string
  /** The skin whose states these are; null for the hero's own look. */
  skinKey: string | null
  states: HeroArtState[]
}

export interface HeroArtLookIndex {
  items: HeroArtLook[]
}

export function heroArtStatesQuery() {
  return queryOptions({
    queryKey: heroKeys.artStates,
    queryFn: ({ signal }) => wikiGet<HeroArtLookIndex>("/hero-art-states", signal),
    staleTime: 300_000,
    retry: false,
  })
}

export function heroPricesQuery(region: string) {
  return queryOptions({
    queryKey: heroKeys.prices(region),
    queryFn: ({ signal }) => wikiGet<HeroPriceIndex>(`/hero-prices?${new URLSearchParams({ region })}`, signal),
    staleTime: 300_000,
    retry: false,
  })
}

/** What every hero is called in each language, with its former and short names (ADR-082). */
export function heroNamesQuery(region: string) {
  return queryOptions({
    queryKey: heroKeys.names(region),
    queryFn: ({ signal }) => wikiGet<HeroNameIndex>(`/hero-names?${new URLSearchParams({ region })}`, signal),
    staleTime: 300_000,
    retry: false,
  })
}

/** What an editorial moment of a hero's history tells (ADR-044); releases and reworks also come from patch changes. */
export type HeroHistoryKind = "RELEASE" | "REPLACED" | "RENAMED" | "NEW_LOOK" | "MOMENT"

/** A moment of a hero's history that patch notes do not hold, in the reader's language (ADR-044). */
export interface HeroHistoryEntry {
  id: string
  kind: HeroHistoryKind
  /** yyyy-mm-dd; only the month or year counts when the precision says so. Left out for an old look of unknown date. */
  happenedOn?: string | null
  datePrecision?: "DAY" | "MONTH" | "YEAR" | null
  patchVariantId?: string
  /** The replaced hero or the old name. */
  formerName?: string
  sourceUrl?: string
  locale: string
  title: string
  body: string
  /** `skinKey` is the hero's skin a picture shows; the Wiki then calls it by that skin's name and `label` is a note. */
  images: { label?: string | null; skinKey?: string | null; asset: HeroMedia }[]
}

/** The hero's written moments, and when it came out in the market read (ADR-044, ADR-053). */
export interface HeroHistoryReading {
  items: HeroHistoryEntry[]
  release?: Release | null
}

export function heroHistoryQuery(heroId: string, locale: string, region: string) {
  return queryOptions({
    queryKey: heroKeys.history(heroId, locale, region),
    queryFn: ({ signal }) =>
      wikiGet<HeroHistoryReading>(
        `/heroes/${encodeURIComponent(heroId)}/history?locale=${encodeURIComponent(locale)}&region=${encodeURIComponent(region)}`,
        signal,
      ),
    staleTime: 300_000,
    retry: 1,
  })
}
