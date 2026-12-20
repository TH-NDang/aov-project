import { localeText } from "@aov/ui/lib/locale-text"
import { useEffect, useMemo, useRef } from "react"
import { useSearchParams } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { WikiIcon } from "../../../components/wiki-icon"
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
import { pinnedLine } from "../../../lib/pinned-line"
import { useMediaQuery } from "../../../lib/use-media-query"
import { HeroFilterChips } from "../../../components/hero-filter-chips"
import { HeroGridSkeleton } from "../components/hero-loading"
import { HeroLetterRail } from "../components/hero-letter-rail"
import { HeroLibraryGrid } from "../components/hero-library-grid"
import { HeroPatchBoard, type ChangedHero } from "../components/hero-patch-board"
import { HeroShowcase } from "../components/hero-showcase"
import { HeroSortSelect } from "../components/hero-sort-select"
import { HeroSortBar } from "../components/hero-sort-bar"
import { HeroFinderPin } from "../components/hero-finder-pin"
import type { HeroFilterGroup } from "../components/hero-filter-tiles"
import { HeroFilterBar } from "../components/hero-filter-bar"
import { raiseHeaderTitle, useLendHeaderTitle } from "../../../components/wiki-header-title"
import { useHeroDirectory } from "./use-hero-directory"
import "./hero-directory.css"

/**
 * Marks the pinned filter bar once the page has scrolled under it, so it takes the header's solid fill only while it covers
 * the list, and raises the list's name into the header then: the name stands right above the bar, so it is under the
 * header by now. The marker is an empty element placed right before the bar: once it has passed the bar's pinned line,
 * the bar is pinned. A scroll listener rather than an intersection observer, because a jump (a letter of the rail, a
 * restored scroll) moves the marker from below the screen to above it without ever crossing it.
 */
function usePinnedBar(active: boolean) {
  const bar = useRef<HTMLDivElement>(null)
  const marker = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const element = bar.current
    const start = marker.current
    if (!active || !element || !start) return
    let line = 0
    let frame = 0
    let pinned: boolean | undefined
    const update = () => {
      frame = 0
      const now = start.getBoundingClientRect().top < line
      if (now === pinned) return
      pinned = now
      element.toggleAttribute("data-stuck", now)
      raiseHeaderTitle(now)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    const measure = () => {
      line = pinnedLine(element)
      update()
    }
    measure()
    // Capture catches a scroll of any element, whichever box ends up scrolling the page.
    document.addEventListener("scroll", schedule, { capture: true, passive: true })
    window.addEventListener("resize", measure)
    return () => {
      document.removeEventListener("scroll", schedule, { capture: true })
      window.removeEventListener("resize", measure)
      cancelAnimationFrame(frame)
      raiseHeaderTitle(false)
    }
  }, [active])
  return { bar, marker }
}

const LIBRARY_ID = "wiki-hero-library"

export function HeroDirectory() {
  const scope = useWikiContext()
  const layout = usePageLayout()
  const { locale } = scope
  const t = localeText(locale)
  const [searchParams] = useSearchParams()
  const library = useHeroDirectory()
  const { query, changes, heroes, selected, counts, visibleHeroes, hasFilters, toggleFilter, clearFilters } = library
  const pinned = usePinnedBar(layout === "compact")
  const finder = useRef<HTMLDivElement>(null)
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
        // Official notes can precede the first published profile for a hero.
        list.push({ id, kind, name: name.charAt(0).toLocaleUpperCase(locale) + name.slice(1) })
      }
    }
    return list
  }, [changes.subjects, heroes, locale, scope])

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
  const picker = <WikiVersionPicker changedVariants={changes.changedVariants} appearance="pill" />
  const found = visibleHeroes.length
  const letters =
    layout === "compact" && library.sort === "name" && !hasFilters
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
      <HeroShowcase heroes={query.data ? heroes : undefined} version={picker} />
      {/*
       * What the version changed comes first and stays whole: it is the version's news, read before looking anything up.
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
            {/* The name and the count; the way back to every hero and the orders are in the bar under it. */}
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
