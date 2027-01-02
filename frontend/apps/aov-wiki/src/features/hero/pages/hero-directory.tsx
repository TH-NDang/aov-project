import { localeText } from "@aov/ui/lib/locale-text"
import { useLayoutEffect, useMemo, useRef } from "react"
import { useSearchParams } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WikiIcon } from "../../../components/wiki-icon"
import { VersionHead } from "../../../components/version-head"
import { WikiVersionPicker } from "../../../components/wiki-version-picker"
import { useWikiContext, wikiText } from "../../../context/wiki-context"
import {
  HERO_CHANGE,
  HERO_DIFFICULTIES,
  HERO_POSITIONS,
  HERO_ROLES,
  localizedHeroOptions,
} from "../../../lib/hero-classifications"
import { heroFormPath } from "../../../lib/hero-forms"
import { changedHeroArt } from "../../../lib/published-change-subjects"
import { testNotesPlace } from "../../../lib/test-build"
import { useChangedTestBuilds } from "../../../lib/wiki-patch-changes"
import { useMediaQuery } from "../../../lib/use-media-query"
import { HeroFilterChips } from "../../../components/hero-filter-chips"
import { CatalogHeading } from "../../../layout/catalog-heading"
import { HeroGridSkeleton } from "../components/hero-loading"
import { HeroLetterRail } from "../components/hero-letter-rail"
import { HeroLibraryGrid } from "../components/hero-library-grid"
import { HeroPatchBoard, type ChangedHero } from "../components/hero-patch-board"
import { HeroSortSelect } from "../components/hero-sort-select"
import { HeroSortBar } from "../components/hero-sort-bar"
import { HeroFinderPin } from "../components/hero-finder-pin"
import type { HeroFilterGroup } from "../../../components/hero-filter-tiles"
import { HeroFilterBar } from "../components/hero-filter-bar"
import { raiseHeaderTitle, useLendHeaderTitle } from "../../../components/wiki-header-title"
import { usePinnedFilterBar } from "../../../components/wiki-filter-bar"
import { useHeroDirectory } from "./use-hero-directory"
import "./hero-directory.css"

const LIBRARY_ID = "wiki-hero-library"

export function HeroDirectory() {
  const scope = useWikiContext()
  const layout = usePageLayout()
  const { locale } = scope
  const t = localeText(locale)
  const [searchParams] = useSearchParams()
  const library = useHeroDirectory()
  const testBuild = scope.shownPatch?.onTest ? scope.shownPatch.code : undefined
  const { query, changes, heroes, selected, counts, visibleHeroes, hasFilters, toggleFilter, clearFilters } = library
  const testBuilds = useChangedTestBuilds("HERO").map((test) => test.variant)
  // The list's name stands right above the bar, so it is under the header by the time the bar pins: it rises into it.
  const pinned = usePinnedFilterBar(layout === "compact", raiseHeaderTitle)
  const finder = useRef<HTMLDivElement>(null)
  // A choice made far down the list puts its answer at the head of the list, so the page goes back there: the reader
  // would otherwise be left among the faded heroes it does not match.
  const chosen = [library.sort, ...Object.values(selected).flat()].join()
  const shownFor = useRef(chosen)
  useLayoutEffect(() => {
    if (shownFor.current === chosen) return
    shownFor.current = chosen
    const grid = document.querySelector<HTMLElement>(`#${LIBRARY_ID} .wiki-hero-grid`)
    if (grid && grid.getBoundingClientRect().top < parseFloat(getComputedStyle(grid).scrollMarginTop))
      grid.scrollIntoView({ block: "start", behavior: "instant" })
  }, [chosen])
  // A preview on resting the pointer only helps a mouse.
  const hovers = useMediaQuery("(hover: hover) and (pointer: fine)")

  // The board's heroes stay the same list while the changes and the heroes do, so a filter does not redraw the board.
  const changed = useMemo(() => {
    const publishedHeroes = new Map(heroes.map((hero) => [hero.id, hero]))
    // Changes are recorded per form, so a form's change opens that form on its hero's page (ADR-024).
    const publishedForms = new Map(
      heroes.flatMap((hero) => (hero.forms ?? []).map((form) => [form.id, { hero, form }] as const)),
    )
    const list: ChangedHero[] = []
    const rows = new Map(changes.patches.flatMap((patch) => patch.rows.map((row) => [row.heroId, row] as const)))
    for (const { id, name, kind } of changes.subjects.values()) {
      const owner = publishedForms.get(id)
      const hero = publishedHeroes.get(id) ?? owner?.hero
      if (hero) {
        const shown = owner?.form ?? hero
        list.push({
          id,
          name: shown.name,
          kind,
          image: shown.head?.currentVersion?.url ?? shown.portrait?.currentVersion?.url,
          portrait: shown.portrait?.currentVersion?.url,
          href: scope.href(
            hero.path ?? (owner ? heroFormPath(hero.code, owner.form.formKey, hero.forms) : `/hero/${hero.code}`),
          ),
        })
      } else if (name) {
        // Official notes can precede the first published profile for a hero. On the test server they carry its pictures,
        // and the hero opens at its place in them.
        const row = rows.get(id)
        const { image, portrait } = changedHeroArt(row ?? {})
        const href =
          testBuild && row?.heroCode ? scope.href(testNotesPlace("hero", row.heroCode, testBuild)) : undefined
        list.push({ id, kind, name: name.charAt(0).toLocaleUpperCase(locale) + name.slice(1), image, portrait, href })
      }
    }
    return list
  }, [changes.patches, changes.subjects, heroes, locale, testBuild, scope])

  const currentFilters = searchParams.toString()
  const returnPath = `/hero${currentFilters ? `?${currentFilters}` : ""}`
  const groups = [
    {
      key: "position" as const,
      label: wikiText(locale, "Vị trí", "Lane"),
      options: localizedHeroOptions(HERO_POSITIONS, locale),
      selected: selected.positions,
      counts: counts.position,
    },
    {
      key: "role" as const,
      label: wikiText(locale, "Vai trò", "Role"),
      options: localizedHeroOptions(HERO_ROLES, locale),
      selected: selected.roles,
      counts: counts.role,
    },
    ...(library.hasDifficulty
      ? [
          {
            key: "difficulty" as const,
            label: wikiText(locale, "Độ khó", "Difficulty"),
            options: localizedHeroOptions(HERO_DIFFICULTIES, locale),
            selected: selected.difficulties,
            counts: counts.difficulty,
          },
        ]
      : []),
    ...(library.hasChanges
      ? [
          {
            key: "changed" as const,
            label: wikiText(locale, "Phiên bản", "Version"),
            options: localizedHeroOptions(HERO_CHANGE, locale),
            selected: selected.changedOnly,
            counts: counts.changed,
          },
        ]
      : []),
  ]
  const filterGroups: HeroFilterGroup[] = groups.map((group) => ({
    key: group.key,
    label: group.label,
    options: group.options,
    selected: group.selected,
    counts: group.counts as ReadonlyMap<string, number>,
    toggle: (value: string) => toggleFilter(group.key, value, group.selected as readonly string[]),
  }))
  const filtersLabel = wikiText(locale, "Bộ lọc tướng", "Hero filters")
  const found = visibleHeroes.length
  const letters =
    library.sort === "name" && !hasFilters
      ? library.runs.map((run) => ({ key: run.key, label: run.label ?? "", count: run.heroes.length }))
      : []
  const title = hasFilters ? wikiText(locale, "Kết quả", "Results") : wikiText(locale, "Tất cả tướng", "All heroes")
  const count =
    query.data &&
    (hasFilters ? wikiText(locale, `${found}/${heroes.length} tướng`, `${found} of ${heroes.length} heroes`) : found)
  // On a phone the header names the list once its own name has scrolled under it.
  useLendHeaderTitle(title, count === undefined || count === null ? undefined : String(count))
  const clear = hasFilters && (
    <button type="button" className="wiki-hero-clear" onClick={() => clearFilters()}>
      <WikiIcon name="close" size={14} />
      {wikiText(locale, "Xóa bộ lọc", "Clear filters")}
    </button>
  )
  // The head of the wide finder: on a phone the way back to every hero and the orders are in the filter bar.
  const listHeading = (
    <>
      <h2 id="wiki-hero-list-title">{title}</h2>
      {count !== undefined && count !== null && <small role="status">{count}</small>}
      <span className="wiki-hero-heading-gap" aria-hidden="true" />
      {clear}
      <HeroSortBar sorts={library.sorts} sort={library.sort} onChange={library.setSort} />
    </>
  )

  return (
    <div className="wiki-hero-directory">
      {layout === "compact" ? (
        <VersionHead changedVariants={changes.changedVariants} testBuilds={testBuilds} />
      ) : (
        <CatalogHeading
          title={wikiText(locale, "Tướng", "Heroes")}
          action={
            <WikiVersionPicker changedVariants={changes.changedVariants} testBuilds={testBuilds} appearance="pill" />
          }
        />
      )}
      {/*
       * The version leads, on the page's first line. What it changed comes next and stays whole: it is the version's
       * news, read before looking anything up.
       * The finder follows, right above the list it narrows: on a wide page a box of chips, on a phone a bar of four
       * buttons pinned under the header. The changed heroes wait for the list, which gives them their pictures and
       * their pages.
       */}
      <HeroPatchBoard
        entries={query.isPending ? [] : changed}
        pending={changes.pending || query.isPending}
        failed={changes.failed}
        retry={changes.retry}
      />
      <section id={LIBRARY_ID} className="wiki-hero-library" aria-labelledby="wiki-hero-list-title">
        {layout === "compact" ? (
          <>
            {/* The way back to every hero and the orders are in the bar under it. */}
            <header className="wiki-hero-list-head">
              <h2 id="wiki-hero-list-title">{title}</h2>
              {count !== undefined && count !== null && <small role="status">{count}</small>}
            </header>
            <span ref={pinned.marker} className="wiki-hero-list-marker" aria-hidden="true" />
            <HeroFilterBar
              ref={pinned.bar}
              groups={filterGroups}
              sorts={library.sorts}
              sort={library.sort}
              onSort={library.setSort}
              onClear={(keys) => clearFilters(keys)}
              found={found}
            />
          </>
        ) : (
          <>
            {/* Ahead of the finder it stands in for, so it is already under the header when the finder leaves. */}
            <HeroFinderPin
              finder={finder}
              groups={filterGroups}
              count={
                hasFilters
                  ? `${found}/${heroes.length}`
                  : wikiText(
                      locale,
                      `${heroes.length} tướng`,
                      `${heroes.length} ${heroes.length === 1 ? "hero" : "heroes"}`,
                    )
              }
              onClear={hasFilters ? () => clearFilters() : undefined}
              order={<HeroSortSelect sorts={library.sorts} sort={library.sort} onChange={library.setSort} short />}
            />
            {/* The finder heads the list it narrows: the list's name, count and orders, then the filters. */}
            <div ref={finder} className="wiki-hero-finder" aria-label={filtersLabel} role="group">
              <header className="wiki-hero-finder-head">{listHeading}</header>
              <div className="wiki-hero-filter-groups">
                {filterGroups.map((group) => (
                  <HeroFilterChips
                    key={group.key}
                    label={group.label}
                    options={group.options}
                    selected={group.selected}
                    onToggle={group.toggle}
                    counts={group.counts}
                  />
                ))}
              </div>
            </div>
          </>
        )}
        {query.isError && !query.data ? (
          <div className="wiki-hero-list-state wiki-mascot-state" role="status">
            <h2>{wikiText(locale, "Chưa thể tải thư viện Tướng", "Could not load the hero library")}</h2>
            <p>{wikiText(locale, "Vui lòng kiểm tra kết nối và thử lại.", "Check your connection and try again.")}</p>
            <button type="button" onClick={() => void query.refetch()} disabled={query.isFetching}>
              {t("Thử lại", "Retry")}
            </button>
          </div>
        ) : query.data && !heroes.length ? (
          <div className="wiki-hero-list-state wiki-mascot-state" role="status">
            <h2>{wikiText(locale, "Thư viện đang được bổ sung", "More heroes are on the way")}</h2>
            <p>
              {wikiText(locale, "Các tướng được công bố sẽ xuất hiện tại đây.", "Published heroes will appear here.")}
            </p>
          </div>
        ) : (
          <>
            {/* Nothing matches: a line says so above the grid, which stays, every hero faded under it. */}
            {query.data && hasFilters && !found && (
              <p className="wiki-hero-no-match" role="status">
                {wikiText(
                  locale,
                  "Không có tướng khớp. Thử bỏ bớt điều kiện lọc.",
                  "No hero matches. Try removing a filter.",
                )}{" "}
                <button type="button" onClick={() => clearFilters()}>
                  {wikiText(locale, "Xóa bộ lọc", "Clear filters")}
                </button>
              </p>
            )}
            {query.data ? (
              <HeroLibraryGrid
                runs={library.runs}
                total={heroes.length}
                matched={visibleHeroes}
                filtering={hasFilters}
                from={returnPath}
                standings={library.standings}
                prices={library.prices}
                pricedBy={library.sort === "gold" || library.sort === "voucher" ? library.sort : undefined}
                releases={library.releases}
                datedFirst={library.sort === "release"}
                preview={layout !== "compact" && hovers}
                railRoom={letters.length > 1}
              />
            ) : (
              <HeroGridSkeleton />
            )}
          </>
        )}
      </section>
      {letters.length > 1 && <HeroLetterRail letters={letters} gridId={LIBRARY_ID} />}
    </div>
  )
}
