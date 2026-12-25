import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { useQuery } from "@tanstack/react-query"
import { useLocation, useNavigate } from "react-router"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useRevealedCount } from "@aov/ui/hooks/use-revealed-rows"
import { CatalogHeading } from "../../layout/catalog-heading"
import { SkinMonthsLink, SkinReleases, SkinReleasesLoading } from "./skin-releases"
import { useWikiContext, useWikiText, wikiText } from "../../context/wiki-context"
import { skinCatalogQuery, type SkinEntry } from "../../lib/skin-api"
import { heroCatalogQuery } from "../../lib/hero-api"
import { libraryHeroes } from "../../lib/hero-forms"
import { formHolders } from "../../lib/hero-list-order"
import { useSkinColumns } from "./skin-columns"
import { groupSkins } from "../../lib/skin-groups"
import { heroesByName, sectionStarts, skinsByName, skinsByPassLevel, skinsByTier } from "../../lib/skin-sections"
import { recentSkins, skinsByRelease } from "../../lib/skin-release"
import { matchesTier, obtainOptions, obtainWays, tierForLabel, tierOptions } from "../../lib/skin-tiers"
import { marketMark, marketMarksOf } from "../../lib/skin-markets"
import { SkinPreview, skinId } from "../../components/skin-preview"
import { usePassRewardIndex } from "../../components/skin-pass-level"
import { SkinResults, type SkinListing } from "./skin-results"
import { SkinMorePlaceholder } from "./skin-loading"
import { scrollToSection, SkinJumpStrip, useActiveSection } from "./skin-jump"
import { SkinToolbar } from "./skin-toolbar"
import type { FilterOption } from "./skin-filters"
import { useSkinFilters } from "./use-skin-filters"
import "./skin-directory.css"

/** The tier filter's value for the battle pass theme (`?tier=so-su-menh`). */
const BATTLE_PASS_TIER = "so-su-menh"

/** How many heroes join the page each time the reader nears its end. */
const GROUP_STEP = 8

export function SkinDirectory() {
  const scope = useWikiContext()
  const text = useWikiText()
  const layout = usePageLayout()
  const columns = useSkinColumns()
  const filters = useSkinFilters()
  const { hero, tier, obtain, market, legacyLabel, view, hasFilters } = filters
  // The collection is read as it is today, not as of a patch: the library is arranged by when skins came out (ADR-053).
  const query = useQuery(skinCatalogQuery({ region: scope.region, locale: scope.locale }))
  // Every hero of the hero list, which the hero filter's list reads too. A hero with forms (Flowborn) stands there as each
  // of its forms, as in the hero library, since each form holds its own skins; a link naming the hero shows them all.
  const heroCatalog = useQuery(heroCatalogQuery(scope))
  const holders = useMemo(() => formHolders(heroCatalog.data?.items ?? []), [heroCatalog.data])
  const [selected, setSelected] = useState<SkinEntry | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set())
  const focusNext = useRef<string | null>(null)
  const pendingJump = useRef<string | null>(null)

  const matches = useMemo(
    () =>
      (query.data?.items ?? []).filter(
        (skin) =>
          (!hero || skin.heroCode === hero || holders.get(skin.heroCode) === hero) &&
          matchesTier(skin, tier) &&
          (!obtain || obtainWays(skin).includes(obtain)) &&
          (!market || marketMark(skin.markets, scope.region) === market),
      ),
    [query.data, hero, holders, tier, obtain, market, scope.region],
  )
  // Each hero's skins finest first; the heroes with the most skins first.
  const groups = useMemo(() => groupSkins(matches, scope.locale), [matches, scope.locale])
  const tiers = useMemo(
    () => tierOptions(query.data?.items ?? [], query.data?.groups ?? [], scope.locale),
    [query.data, scope.locale],
  )
  const ways = useMemo(() => obtainOptions(query.data?.items ?? []), [query.data])
  const marketMarks = useMemo(() => marketMarksOf(query.data?.items ?? [], scope.region), [query.data, scope.region])
  // A tier, a way or a market picks a few skins from many heroes: one grid of them reads better than a row per hero.
  const mixed = (!!tier || !!obtain || !!market) && groups.length > 1
  // Battle pass skins from many heroes stand by the level that gave them instead, once the levels have come.
  const passRewards = usePassRewardIndex(mixed && (tier === BATTLE_PASS_TIER || obtain === "battle-pass"))

  /**
   * The views by release, by tier and by skin name lay every skin out in sections of one month, one rank or one
   * letter; heroes A–Z puts the hero rows under their letters. One hero, or a few skins picked from many, keep the plain rows or the one grid.
   */
  const listing = useMemo<SkinListing>(() => {
    if (view === "release")
      return { kind: "skin-sections", mode: "release", sections: skinsByRelease(matches, scope.locale) }
    if (view === "tier") return { kind: "skin-sections", mode: "tier", sections: skinsByTier(matches, scope.locale) }
    if (view === "name") return { kind: "skin-sections", mode: "letter", sections: skinsByName(matches, scope.locale) }
    if (passRewards)
      return {
        kind: "skin-sections",
        mode: "pass-level",
        sections: skinsByPassLevel(matches, passRewards, scope.locale),
      }
    if (mixed) return { kind: "grid", skins: groups.flat() }
    if (view === "hero-name" && groups.length > 1)
      return { kind: "hero-sections", sections: heroesByName(groups, scope.locale) }
    return { kind: "rows", groups }
  }, [view, matches, mixed, passRewards, groups, scope.locale])
  const sections = listing.kind === "skin-sections" || listing.kind === "hero-sections" ? listing.sections : null
  /** The heroes in the order drawn, each with its skins; one list of every skin where the page mixes heroes. */
  const heroRows = useMemo(
    () =>
      listing.kind === "rows"
        ? listing.groups
        : listing.kind === "hero-sections"
          ? listing.sections.flatMap((section) => section.items)
          : null,
    [listing],
  )

  // An address made before labels were grouped names one label; once the collection is in, it names its tier.
  const { replaceLegacyLabel } = filters
  useEffect(() => {
    if (legacyLabel && query.data) replaceLegacyLabel(tierForLabel(legacyLabel, query.data.items, query.data.groups))
  }, [legacyLabel, query.data, replaceLegacyLabel])
  const skins = useMemo(
    () =>
      listing.kind === "grid"
        ? listing.skins
        : listing.kind === "skin-sections"
          ? listing.sections.flatMap((section) => section.items)
          : (heroRows ?? []).flat(),
    [listing, heroRows],
  )
  const steps = useMemo(() => heroRows ?? [skins], [heroRows, skins])

  // A new filter, order or market starts the list again from its first rows.
  const listKey = [listing.kind, hero, tier, obtain, market, view, scope.region, scope.locale].join("|")
  const [viewed, setViewed] = useState({ list: listKey, count: 0 })
  const step = heroRows ? GROUP_STEP : columns * 6
  const reveal = useRevealedCount(listKey, step, viewed.list === listKey ? viewed.count : 0)
  const loader = reveal.loader(heroRows ? heroRows.length : skins.length)

  // The jump strip: the sections the list holds, the one on screen, and a jump that first draws the rows before it.
  const counts = useMemo(
    () => new Map(sections?.map((section) => [section.key, section.items.length] as const) ?? []),
    [sections],
  )
  const sectionKeys = useMemo(() => [...counts.keys()], [counts])
  const active = useActiveSection(sectionKeys)
  function jump(key: string) {
    const start = sections ? sectionStarts<unknown>(sections).get(key) : undefined
    if (start === undefined) return
    if (start + step > reveal.count) setViewed({ list: listKey, count: start + step })
    pendingJump.current = key
    if (scrollToSection(key)) pendingJump.current = null
  }
  // A section that was not drawn yet is scrolled to once it is.
  useLayoutEffect(() => {
    const key = pendingJump.current
    if (key && scrollToSection(key)) pendingJump.current = null
  })

  // Moves the focus to what replaced the control that was just pressed.
  useLayoutEffect(() => {
    const target = focusNext.current
    if (!target) return
    focusNext.current = null
    document.querySelector<HTMLElement>(target)?.focus({ preventScroll: true })
  })

  const count = (value: number) => value.toLocaleString(scope.locale)
  const summary = query.isPending
    ? text("Đang tải trang phục…", "Loading skins…")
    : !query.data
      ? ""
      : groups.length > 1
        ? text(
            `${count(skins.length)} trang phục của ${count(groups.length)} tướng`,
            `${count(skins.length)} skins of ${count(groups.length)} heroes`,
          )
        : `${count(skins.length)} ${text("trang phục", skins.length === 1 ? "skin" : "skins")}`

  /**
   * A control that removes itself by being pressed hands the focus to the filters, which stay.
   */
  function focusFilters() {
    const stop = layout === "compact" ? ".wiki-filter-bar .wiki-filter-field" : ".wiki-skin-toolbar .wiki-tier-trigger"
    document.querySelector<HTMLElement>(stop)?.focus({ preventScroll: true })
  }

  function setFolded(heroId: string, folded: boolean) {
    setExpanded((current) => {
      const next = new Set(current)
      if (folded) next.delete(heroId)
      else next.add(heroId)
      return next
    })
  }

  function open(entry: SkinEntry) {
    setSelected(entry)
    setPreviewOpen(true)
  }

  // A skin picked in the Wiki's search arrives as history state and opens at once, among its hero's skins. The state
  // is taken out of the entry first, so going back to the page never opens it again.
  const location = useLocation()
  const navigate = useNavigate()
  const arriving = (location.state as { openSkin?: string } | null)?.openSkin
  const arrived = arriving ? query.data?.items.find((skin) => skinId(skin) === arriving) : undefined
  useEffect(() => {
    if (!arriving || (!arrived && !query.isSuccess)) return
    void navigate(location.pathname + location.search + location.hash, {
      replace: true,
      state: null,
      preventScrollReset: true,
    })
    if (arrived) {
      setSelected(arrived)
      setPreviewOpen(true)
    }
  }, [arriving, arrived, query.isSuccess, navigate, location.pathname, location.search, location.hash])

  /** Keeps the card of the skin on show in the page, so closing the viewer can return to it. */
  function show(entry: SkinEntry) {
    setSelected(entry)
    if (!heroRows) {
      const index = skins.indexOf(entry)
      if (index >= reveal.count) setViewed({ list: listKey, count: index + 1 })
    } else if (!expanded.has(entry.heroId)) {
      const index = heroRows.findIndex((candidate) => candidate[0].heroId === entry.heroId)
      const group = heroRows[index]
      if (index >= reveal.count) setViewed({ list: listKey, count: index + 1 })
      if (group && group.length > columns && group.indexOf(entry) >= columns - 1) setFolded(entry.heroId, false)
    }
  }

  // Every hero of the list with its face and id, each form on its own: those with no skin yet can be picked as well. The
  // hero that holds forms keeps its name for a link naming it, and a hero of the collection the list lacks its place.
  const heroes = useMemo<FilterOption[]>(() => {
    const ofCollection = new Map((query.data?.heroes ?? []).map((option) => [option.code, option]))
    const catalog = heroCatalog.data?.items ?? []
    const listed = [...libraryHeroes(catalog), ...catalog.filter((item) => item.forms?.length)].map((item) => {
      const option = ofCollection.get(item.code)
      return {
        code: item.code,
        name: option?.name ?? item.name,
        id: item.id,
        image: item.head?.currentVersion?.url ?? option?.image,
      }
    })
    const codes = new Set(listed.map((option) => option.code))
    return [...listed, ...(query.data?.heroes ?? []).filter((option) => !codes.has(option.code))]
  }, [heroCatalog.data, query.data])
  const heroCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const skin of query.data?.items ?? []) {
      // A form's skins count for the hero that holds it too, for a link naming that hero.
      const codes = [skin.heroCode, holders.get(skin.heroCode)].filter((code): code is string => !!code)
      for (const code of codes) counts.set(code, (counts.get(code) ?? 0) + 1)
    }
    return counts
  }, [query.data, holders])
  // A hero picked with no skin at all says so, rather than asking the reader to loosen filters that are not the cause.
  const bareHero =
    hero && query.data && !heroCounts.get(hero) ? (heroes.find((option) => option.code === hero)?.name ?? hero) : ""
  const recent = useMemo(() => recentSkins(query.data?.items ?? [], scope.locale), [query.data, scope.locale])
  const freshHeroes = useMemo(() => [...new Set(recent.map((skin) => skin.heroCode))], [recent])
  // The view by release opens on the same newest months, so the row would only repeat them there.
  const showRecent = view !== "release"
  const showMonths = () => filters.setView("release")
  return (
    <div
      className="wiki-skin-directory"
      style={{ "--skin-columns": columns } as CSSProperties}
      aria-busy={query.isPending}
    >
      <CatalogHeading
        title={text("Trang phục", "Skins")}
        count={query.data && count(query.data.items.length)}
        action={showRecent && recent.length > 0 && <SkinMonthsLink onClick={showMonths} />}
      />
      {showRecent &&
        (query.isPending ? (
          <SkinReleasesLoading />
        ) : (
          <SkinReleases skins={recent} onOpen={open} onShowMonths={showMonths} />
        ))}
      <SkinToolbar
        layout={layout}
        filters={filters}
        heroes={heroes}
        heroCounts={heroCounts}
        freshHeroes={freshHeroes}
        tiers={tiers}
        ways={ways}
        marketMarks={marketMarks}
        skinCount={skins.length}
        strip={
          // A few pass levels need no strip to jump between them.
          sections &&
          sections.length > 1 &&
          !passRewards && <SkinJumpStrip view={view} counts={counts} active={active} onJump={jump} />
        }
        onFiltersCleared={focusFilters}
      />
      {/* The count under the filters was dropped (owner, 29/11/2026): the title above already says how many skins there
          are, and on a phone the header names the list with its count once the filters pin. Screen readers still hear
          what the filters keep. */}
      <p className="sr-only" role="status" aria-live="polite">
        {summary}
      </p>
      {query.isError && !!query.data && (
        <div className="wiki-skin-refresh-error" role="status">
          {text("Chưa cập nhật được danh sách.", "The collection could not be refreshed.")}
          <button type="button" onClick={() => void query.refetch()} disabled={query.isFetching}>
            {wikiText(scope.locale, "Thử lại", "Retry")}
          </button>
        </div>
      )}
      <SkinResults
        state={query.isPending ? "loading" : query.isError && !query.data ? "error" : "ready"}
        listing={listing}
        empty={!skins.length}
        themes={query.data?.groups ?? []}
        revealed={reveal.count}
        layout={layout}
        columns={columns}
        hasFilters={hasFilters}
        bareHero={bareHero}
        expanded={expanded}
        focusNext={focusNext}
        retrying={query.isFetching}
        onRetry={() => void query.refetch()}
        onClearFilters={() => {
          focusFilters()
          filters.clear()
        }}
        onFold={setFolded}
        onOpen={open}
      />
      {!query.isPending && skins.length > 0 && (
        <InfiniteScroll
          query={loader}
          label={text("Đang tải thêm trang phục…", "Loading more skins…")}
          placeholder={<SkinMorePlaceholder cards={!heroRows} />}
        />
      )}
      <SkinPreview
        skin={selected}
        groups={steps}
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        onMove={show}
      />
    </div>
  )
}
