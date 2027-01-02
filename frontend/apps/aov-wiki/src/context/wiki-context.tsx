import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { useLocation, useNavigate, useSearchParams } from "react-router"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { warehouseListPath, wikiScopeHref, wikiSection } from "../lib/wiki-catalog"
import { readBrowsingPreferences, saveBrowsingPreferences } from "../lib/browsing-preferences"
import { homeVersion, versionNamed, versionRead } from "../lib/home-version"
import { deviceMarket, readerDevice } from "../lib/reader-home"
import { isWikiLocale } from "@aov/ui/lib/wiki-routes"
import { testBuildPatch } from "../lib/test-build"
import { testServerQuery } from "../lib/updates-api"
import { catalogContextQuery, regionsQuery } from "./wiki-context-api"
import { useWikiAddress } from "./wiki-address"
import { localeText, marketName } from "@aov/ui/lib/locale-text"
import { LocaleProvider } from "@aov/ui/hooks/use-locale-text"

export interface WikiRegion {
  code: string
  displayName: string
  productName: string
  defaultLocale: string
  timeZone: string
  available: boolean
  unavailableReason?: string | null
}
/** An interface language of the catalog, as a locale code; the Wiki names languages itself. */
export interface WikiLanguage {
  code: string
}
export interface WikiPatch {
  id: string
  patchId?: string
  seasonId: string
  code: string
  title?: string | null
  rulesetId: string
  ordinal: number
  published: boolean
  regionalDate?: string | null
  unknownDate?: boolean
  isCurrent: boolean
  /** Set for a patch still on the game's test server, which no list of released versions holds (ADR-052). */
  onTest?: boolean
  /** The reader's own market, when it already plays a patch that is on the test server here (ADR-106). */
  playedIn?: string
}
export interface WikiSeason {
  id: string
  code: string
  displayName: string
  ordinal: number
  isCurrent: boolean
}
export interface WikiOptions {
  regions: WikiRegion[]
  languages: WikiLanguage[]
  seasons: WikiSeason[]
  patches: WikiPatch[]
  currentSeasonId?: string | null
  currentPatchVariantId?: string | null
  currentRulesetId?: string | null
}
export interface WikiScope {
  region: string
  locale: string
  seasonId: string
  patchVariantId: string
  includeUnscoped: boolean
}
export type CatalogContextResponse = {
  regions: WikiRegion[]
  locales: WikiLanguage[]
  seasons: {
    id: string
    code: string
    name: string
    ordinal: number
    current: boolean
    patches: Omit<WikiPatch, "seasonId" | "isCurrent">[]
  }[]
  current?: { rulesetId?: string | null; seasonId?: string | null; patchVariantId?: string | null }
}

export const wikiText = (locale: string, vietnamese: string, english: string) => localeText(locale)(vietnamese, english)

function normalizeOptions(value: CatalogContextResponse): WikiOptions {
  return {
    regions: value.regions,
    languages: value.locales.filter((language) => isWikiLocale(language.code)),
    seasons: value.seasons.map((season) => ({
      id: season.id,
      code: season.code,
      displayName: season.name,
      ordinal: season.ordinal,
      isCurrent: season.current,
    })),
    patches: value.seasons.flatMap((season) =>
      season.patches.map((patch) => ({
        ...patch,
        seasonId: season.id,
        isCurrent: patch.id === value.current?.patchVariantId,
      })),
    ),
    currentSeasonId: value.current?.seasonId,
    currentPatchVariantId: value.current?.patchVariantId,
    currentRulesetId: value.current?.rulesetId,
  }
}

/** Markets the API lists that the Wiki does not offer; a request for one reads the reader's market instead. */
const HIDDEN_MARKETS = new Set(["GLOBAL"])
const DEFAULT_MARKET = "VN"
/** Whether the Wiki can be read in a market. Until the list of markets arrives, every market it may hold counts. */
const offers = (code: string, markets: readonly WikiRegion[] | undefined) =>
  !HIDDEN_MARKETS.has(code.toUpperCase()) &&
  (!markets || markets.some((market) => market.code === code && market.available))

/** The pages read at a version: the heroes and the armory. */
const readsVersion = (section: string) => section === "hero" || section.startsWith("warehouse/")

function useWikiState() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { pathname, hash } = useLocation()
  const section = wikiSection(pathname, params.get("tab"))
  const { locale, switchLocale, address } = useWikiAddress()
  const [preferences] = useState(readBrowsingPreferences)
  const [readerMarket] = useState(() => deviceMarket(readerDevice()))
  const markets = useQuery(regionsQuery)
  // A saved or linked market the Wiki does not offer, or no longer, gives way to the one it does.
  const saved = preferences.region && offers(preferences.region, markets.data) ? preferences.region : DEFAULT_MARKET
  const implied = useMemo(() => ({ region: saved }), [saved])
  const askedRegion = params.get("region")
  const region = askedRegion && offers(askedRegion, markets.data) ? askedRegion : implied.region
  const seasonId = params.get("season") ?? ""
  const askedPatch = params.get("patch") ?? ""
  const includeUnscoped = params.get("unscoped") === "1"
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  const context = useQuery({ ...catalogContextQuery(region, locale), select: normalizeOptions })
  const currentPatch = context.data?.currentPatchVariantId
  // A reader of another market than the page's, where nobody chose the page's for them, may be a version ahead.
  const homeMarket = readerMarket && readerMarket !== region && !askedRegion ? readerMarket : undefined
  // An address can name a patch that is still on the test server; the list of released versions does not hold it.
  const seeksTestBuild = !!askedPatch && context.isSuccess && !context.data.patches.some(({ id }) => id === askedPatch)
  const testServer = useQuery({
    ...testServerQuery({ region, locale }),
    enabled: seeksTestBuild || !!homeMarket,
    // Another language only changes the words, so the page stays at its version while they arrive.
    placeholderData: keepPreviousData,
  })
  const waiting = testServer.data
  const home = useMemo(() => homeMarket && homeVersion(waiting ?? [], homeMarket)?.variantId, [homeMarket, waiting])
  const patchVariantId = readsVersion(section)
    ? versionRead({ season: seasonId, patch: askedPatch }, { current: currentPatch, home })
    : askedPatch
  const released = context.data?.patches.find((patch) => patch.id === (patchVariantId || currentPatch))
  const testBuild = useMemo(() => {
    const release = waiting?.find((patch) => patch.variantId === patchVariantId)
    return release && testBuildPatch(release, context.data?.currentRulesetId ?? "", homeMarket)
  }, [waiting, patchVariantId, context.data?.currentRulesetId, homeMarket])
  // A link can carry a market or a version that is not there for this reader: one that is closed, or was taken back.
  // The page opens without it (ADR-106). The pages of updates name their patch by code in the same place.
  const settled = context.isSuccess && !context.isFetching
  const listed = testServer.isSuccess && !testServer.isPlaceholderData
  const strays = [
    askedRegion && askedRegion !== region && "region",
    section !== "updates" && seeksTestBuild && settled && listed && !testBuild && "patch",
    seasonId && settled && !context.data.seasons.some((season) => season.id === seasonId) && "season",
  ]
    .filter(Boolean)
    .join()
  useEffect(() => {
    if (!strays) return
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const key of strays.split(",")) next.delete(key)
        return next
      },
      { replace: true },
    )
  }, [strays, setParams])
  // The language is kept even before the markets arrive: it decides where `/` and older addresses lead. A market is kept
  // only once the API offers it.
  useEffect(() => {
    saveBrowsingPreferences({ region: markets.data ? region : implied.region, locale })
  }, [region, locale, markets.data, implied])

  const setRegion = useCallback(
    (value: string) => {
      if (!markets.data?.some((market) => market.code === value && market.available)) return
      const next = new URLSearchParams(params)
      next.set("region", value)
      for (const key of [
        "season",
        "patch",
        "unscoped",
        "hero",
        "revision",
        "q",
        "group",
        "role",
        "position",
        "rarity",
        "tier",
        "obtain",
        "skill",
      ])
        next.delete(key)
      void navigate({ pathname: warehouseListPath(pathname), search: `?${next}` })
    },
    [markets.data, navigate, params, pathname],
  )
  /** The same page in another language: its address in that language (ADR-039). */
  const setLocale = useCallback(
    (value: string) => {
      if (isWikiLocale(value)) switchLocale(value)
    },
    [switchLocale],
  )
  const addressOf = useCallback(
    (value: { seasonId: string; patchVariantId: string }) => {
      const next = new URLSearchParams(params)
      const patch = versionNamed(
        { season: value.seasonId, patch: value.patchVariantId },
        { current: currentPatch, home },
      )
      if (value.seasonId) next.set("season", value.seasonId)
      else next.delete("season")
      if (patch) next.set("patch", patch)
      else next.delete("patch")
      return next
    },
    [params, currentPatch, home],
  )
  /** Reads the page at a version, the one in force when neither is named. */
  const setScope = useCallback(
    (value: { seasonId: string; patchVariantId: string; includeUnscoped?: boolean }) => {
      const next = addressOf(value)
      if (value.includeUnscoped !== undefined) {
        if (value.includeUnscoped) next.set("unscoped", "1")
        else next.delete("unscoped")
      }
      // An open armory entry may not exist in the new version, so it closes.
      void navigate({ pathname: warehouseListPath(pathname), search: `?${next}` })
    },
    [navigate, addressOf, pathname],
  )
  /** Moves the page, entry and all, to a version that has what its link names. */
  const moveToVersion = useCallback(
    (id: string) =>
      void navigate(
        { pathname, search: `?${addressOf({ seasonId: "", patchVariantId: id })}`, hash },
        { replace: true },
      ),
    [navigate, addressOf, pathname, hash],
  )
  const href = useCallback(
    (path: string) =>
      wikiScopeHref(path, { region, locale, seasonId, patchVariantId: askedPatch, includeUnscoped, section, implied }),
    [region, locale, seasonId, askedPatch, includeUnscoped, section, implied],
  )
  /**
   * The address a reader sees for an internal path, with the page's scope: for a plain `<a>`, a copied link or rich
   * text. Router links and `navigate` take the internal path from `href` and get the address by themselves.
   */
  const link = useCallback((path: string) => address(href(path)), [address, href])
  const marketList = markets.data ?? context.data?.regions
  const regions = useMemo(
    () =>
      (marketList ?? [])
        .filter((market) => !HIDDEN_MARKETS.has(market.code))
        .map((market) => ({
          ...market,
          displayName: marketName(market.code, locale, market.displayName),
        })),
    [marketList, locale],
  )
  return {
    region,
    section,
    locale,
    implied,
    seasonId,
    patchVariantId,
    includeUnscoped,
    setRegion,
    setLocale,
    setScope,
    moveToVersion,
    href,
    link,
    options: context.data,
    /**
     * The one version the page is read at: the version its address names, released or still on the test server, or the
     * version in force, or the one the reader's own market already plays. None while a whole season is read, or when the
     * address names a version the market does not have.
     */
    shownPatch: seasonId && !patchVariantId ? undefined : (released ?? testBuild),
    /** The reader's own market, when the page is another's, and the version it plays ahead of the page's (ADR-106). */
    homeMarket,
    homeVersionId: home,
    /** Which version the reader gets is not known yet. */
    homePending: !!homeMarket && testServer.isPending,
    optionsPending: context.isPending || (seeksTestBuild && testServer.isPending),
    optionsError: context.error,
    retryOptions: context.refetch,
    regions,
    regionsPending: markets.isPending,
    regionsError: markets.error,
    retryRegions: markets.refetch,
  }
}
const WikiContext = createContext<ReturnType<typeof useWikiState> | null>(null)
export function WikiContextProvider({ children }: { children: ReactNode }) {
  const state = useWikiState()
  // A reader who may be a version ahead would see every number change under them, so the first page waits for that.
  if (state.homePending) return null
  return (
    <WikiContext.Provider value={state}>
      <LocaleProvider locale={state.locale}>{children}</LocaleProvider>
    </WikiContext.Provider>
  )
}
export function useWikiContext() {
  const context = useContext(WikiContext)
  if (!context) throw new Error("WikiContextProvider is required.")
  return context
}

/**
 * The Wiki's one way to write interface text in the reader's language: `const text = useWikiText()`, then
 * `text(vietnamese, english)`. Code outside components calls `wikiText(locale, vietnamese, english)`.
 */
export function useWikiText() {
  const { locale } = useWikiContext()
  return useMemo(() => localeText(locale), [locale])
}
