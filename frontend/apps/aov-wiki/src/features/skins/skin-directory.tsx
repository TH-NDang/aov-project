import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { useQuery } from "@tanstack/react-query"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useRevealedCount } from "@aov/ui/hooks/use-revealed-rows"
import { SkinReleases } from "./skin-releases"
import { useWikiContext, useWikiText, wikiText } from "../../context/wiki-context"
import { normalizedHeroSearch } from "../../lib/hero-classifications"
import { skinCatalogQuery, type SkinEntry } from "../../lib/skin-api"
import { SkinShowcase } from "./skin-showcase"
import { useSkinColumns } from "./skin-columns"
import { groupSkins } from "../../lib/skin-groups"
import { heroesByName, sectionStarts, skinsByName, skinsByTier } from "../../lib/skin-sections"
import { skinsByRelease } from "../../lib/skin-release"
import { matchesTier, obtainOptions, obtainWays, tierForLabel, tierOptions } from "../../lib/skin-tiers"
import { SkinPreview } from "../../components/skin-preview"
import { SkinResults, type SkinListing } from "./skin-results"
import { SkinMorePlaceholder } from "./skin-loading"
import { scrollToSection, SkinJumpStrip, useActiveSection } from "./skin-jump"
import { SkinFilterStatus } from "./skin-filter-status"
import { SkinToolbar } from "./skin-toolbar"
import { useSkinFilters } from "./use-skin-filters"
import "./skin-directory.css"

/** How many heroes join the page each time the reader nears its end. */
const GROUP_STEP = 8

export function SkinDirectory() {
  const scope = useWikiContext()
  const text = useWikiText()
  const layout = usePageLayout()
  const columns = useSkinColumns()
  const filters = useSkinFilters()
  const { search, hero, tier, obtain, legacyLabel, view, hasFilters } = filters
  // The collection is read as it is today, not as of a patch: the library is arranged by when skins came out (ADR-053).
  const query = useQuery(skinCatalogQuery({ region: scope.region, locale: scope.locale }))
  const [selected, setSelected] = useState<SkinEntry | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set())
  const focusNext = useRef<string | null>(null)
  const pendingJump = useRef<string | null>(null)

  const matches = useMemo(() => {
    const terms = normalizedHeroSearch(search).split(/\s+/).filter(Boolean)
    return (query.data?.items ?? []).filter((skin) => {
      if (hero && skin.heroCode !== hero) return false
      if (!matchesTier(skin, tier) || (obtain && !obtainWays(skin).includes(obtain))) return false
      if (!terms.length) return true
      const names = normalizedHeroSearch(`${skin.heroName} ${skin.heroCode} ${skin.name} ${skin.skinKey}`)
      return terms.every((term) => names.includes(term))
    })
  }, [query.data, search, hero, tier, obtain])
  // Each hero's skins finest first; the heroes with the most skins first.
  const groups = useMemo(() => groupSkins(matches, scope.locale), [matches, scope.locale])
  const tiers = useMemo(
    () => tierOptions(query.data?.items ?? [], query.data?.groups ?? [], scope.locale),
    [query.data, scope.locale],
  )
  const ways = useMemo(() => obtainOptions(query.data?.items ?? []), [query.data])
  // A search, a tier or a way picks a few skins from many heroes: one grid of them reads better than a row per hero.
  const mixed = (!!search || !!tier || !!obtain) && groups.length > 1

  /**
   * The views by release, by tier and by skin name lay every skin out in sections of one month, one rank or one
   * letter; heroes A–Z puts the hero rows under their letters. One hero, or a few skins picked from many, keep the plain rows or the one grid.
   */
  const listing = useMemo<SkinListing>(() => {
    if (view === "release")
      return { kind: "skin-sections", mode: "release", sections: skinsByRelease(matches, scope.locale) }
    if (view === "tier") return { kind: "skin-sections", mode: "tier", sections: skinsByTier(matches, scope.locale) }
    if (view === "name") return { kind: "skin-sections", mode: "letter", sections: skinsByName(matches, scope.locale) }
    if (mixed) return { kind: "grid", skins: groups.flat() }
    if (view === "hero-name" && groups.length > 1)
      return { kind: "hero-sections", sections: heroesByName(groups, scope.locale) }
    return { kind: "rows", groups }
  }, [view, matches, mixed, groups, scope.locale])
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
  const listKey = [listing.kind, search, hero, tier, obtain, view, scope.region, scope.locale].join("|")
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
   * A control that removes itself by being pressed hands the focus to the filters, which stay. Never to the search
   * field, where a touch screen would raise its keyboard.
   */
  function focusFilters() {
    const stop = layout === "compact" ? ".public-filter-button" : ".wiki-skin-select"
    document.querySelector<HTMLElement>(`.wiki-skin-toolbar ${stop}`)?.focus({ preventScroll: true })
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

  const heroes = query.data?.heroes ?? []
  return (
    <div
      className="wiki-skin-directory"
      style={{ "--skin-columns": columns } as CSSProperties}
      aria-busy={query.isPending}
    >
      <SkinShowcase skins={query.data?.items} count={query.data?.items.length} onOpen={open} />
      {/* The view by release opens on the same newest months, so the row would only repeat them there. */}
      {view !== "release" && (
        <SkinReleases skins={query.data?.items ?? []} onOpen={open} onShowMonths={() => filters.setView("release")} />
      )}
      <SkinToolbar
        layout={layout}
        filters={filters}
        heroes={heroes}
        tiers={tiers}
        ways={ways}
        skinCount={skins.length}
        strip={
          sections && sections.length > 1 && <SkinJumpStrip view={view} counts={counts} active={active} onJump={jump} />
        }
        onFiltersCleared={focusFilters}
      />
      {/* The count under the search was dropped (owner, 29/11/2026): the scene above already says how many skins there
          are. Screen readers still hear what the filters keep. */}
      {layout === "wide" && (
        <p className="sr-only" role="status" aria-live="polite">
          {summary}
        </p>
      )}
      {layout === "compact" && (
        <SkinFilterStatus
          filters={filters}
          heroes={heroes}
          tiers={tiers}
          summary={summary}
          ready={!!query.data}
          onFiltersCleared={focusFilters}
        />
      )}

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
