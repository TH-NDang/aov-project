import { useEffect, useRef, type ReactNode } from "react"
import { PublicFilterSheet } from "@aov/ui/components/public-filter-sheet"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import type { PageLayout } from "@aov/ui/hooks/use-page-layout"
import { SkinIcon } from "../../components/skin-icon"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { pinnedLine } from "../../lib/pinned-line"
import type { SkinView } from "../../lib/skin-sections"
import type { ObtainWay, TierOption } from "../../lib/skin-tiers"
import { HeroFilter, type FilterOption } from "./skin-filters"
import {
  ObtainChoices,
  ObtainMark,
  PictureFilter,
  TierChoices,
  TierMark,
  obtainName,
  tierName,
} from "./skin-tier-picker"
import type { SkinFilters } from "./use-skin-filters"

/**
 * Marks a pinned bar once the page has scrolled under it, so the bar gets a backing only while it covers content.
 * The marker is an empty element placed right before the bar.
 */
function usePinnedBar(layout: PageLayout) {
  const bar = useRef<HTMLElement>(null)
  const marker = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const element = bar.current
    const start = marker.current
    if (!element || !start) return
    if (typeof IntersectionObserver === "undefined") {
      element.setAttribute("data-stuck", "")
      return
    }
    const top = pinnedLine(element)
    const observer = new IntersectionObserver(
      ([entry]) =>
        element.toggleAttribute("data-stuck", !entry.isIntersecting && entry.boundingClientRect.top <= top + 1),
      { rootMargin: `${-(top + 1)}px 0px 0px 0px` },
    )
    observer.observe(start)
    return () => observer.disconnect()
  }, [layout])
  return { bar, marker }
}

/** The ways to lay the collection out, with a line on what each puts first. */
function skinViews(text: ReturnType<typeof useWikiText>): { value: SkinView; label: string; hint: string }[] {
  return [
    {
      value: "hero",
      label: text("Theo tướng", "By hero"),
      hint: text("Tướng nhiều trang phục trước", "Heroes with most skins first"),
    },
    {
      value: "release",
      label: text("Ngày ra mắt", "Release date"),
      hint: text("Từng tháng, mới ra mắt trước", "Month by month, newest first"),
    },
    {
      value: "hero-name",
      label: text("Tên tướng A–Z", "Hero name A–Z"),
      hint: text("Tướng theo chữ cái", "Heroes by letter"),
    },
    {
      value: "tier",
      label: text("Theo bậc", "By tier"),
      hint: text("Mọi trang phục, bậc cao trước", "Every skin, finest first"),
    },
    {
      value: "name",
      label: text("Tên trang phục A–Z", "Skin name A–Z"),
      hint: text("Mọi trang phục theo chữ cái", "Every skin by letter"),
    },
  ]
}

/**
 * The filters, pinned under the header: on wide screens the list's name, then the hero list, the tier and
 * way-to-obtain pickers, the view and a way to clear them all; on phones the hero list and one sheet holding the rest. A view in sections adds a row
 * of its letters or ranks under them. Finding a skin by name is the header search's job.
 */
export function SkinToolbar({
  layout,
  filters,
  heroes,
  heroCounts,
  freshHeroes,
  tiers,
  ways,
  skinCount,
  strip,
  onFiltersCleared,
}: {
  layout: PageLayout
  filters: SkinFilters
  heroes: FilterOption[]
  /** How many skins each hero has, by code. */
  heroCounts: ReadonlyMap<string, number>
  /** The heroes of the newest skins, newest first. */
  freshHeroes: readonly string[]
  tiers: TierOption[]
  ways: ObtainWay[]
  /** How many skins the filters leave. */
  skinCount: number
  /** The row of letters or ranks of a view in sections, pinned with the filters. */
  strip?: ReactNode
  /** Before a control that removes itself is pressed, so the focus has somewhere to go. */
  onFiltersCleared: () => void
}) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const pinned = usePinnedBar(layout)
  const { hero, tier, obtain, view, activeFilters, hasFilters, update, pathWith, setView, clear } = filters
  const views = skinViews(text)
  const viewLabel = text("Xếp theo", "Arrange by")
  const current = views.find((option) => option.value === view) ?? views[0]

  const tierLabel = text("Bậc", "Tier")
  const obtainLabel = text("Cách sở hữu", "How to get")
  const heroFilter = (named: boolean) => (
    <HeroFilter
      named={named}
      value={hero}
      options={heroes}
      counts={heroCounts}
      fresh={freshHeroes}
      pathOf={(code) => pathWith("hero", code)}
      clearPath={pathWith("hero", "")}
      onClear={() => update("hero", "")}
    />
  )
  const chosenTier = tiers.find((option) => option.value === tier)

  return (
    <>
      <span ref={pinned.marker} className="wiki-skin-toolbar-marker" aria-hidden="true" />
      {layout === "compact" ? (
        <section
          ref={pinned.bar}
          className="wiki-skin-toolbar wiki-skin-toolbar-compact"
          data-under-header
          aria-label={text("Bộ lọc trang phục", "Skin filters")}
        >
          <div className="wiki-skin-toolbar-row">
            {heroFilter(true)}
            <PublicFilterSheet
              title={text("Lọc và sắp xếp", "Filter and sort")}
              triggerLabel={text("Lọc", "Filter")}
              count={(tier ? 1 : 0) + (obtain ? 1 : 0)}
              resetLabel={text("Xóa lọc", "Clear")}
              onReset={() => clear(["tier", "obtain"])}
              resultLabel={text(
                `Xem ${skinCount.toLocaleString(locale)} trang phục`,
                `Show ${skinCount.toLocaleString(locale)} ${skinCount === 1 ? "skin" : "skins"}`,
              )}
            >
              <div className="wiki-skin-sheet">
                {!!tiers.length && (
                  <div className="wiki-skin-sheet-field">
                    <span>{tierLabel}</span>
                    <TierChoices
                      options={tiers}
                      value={tier}
                      onChange={(value) => update("tier", value)}
                      layout="compact"
                    />
                  </div>
                )}
                {!!ways.length && (
                  <div className="wiki-skin-sheet-field">
                    <span>{obtainLabel}</span>
                    <ObtainChoices
                      options={ways}
                      value={obtain}
                      onChange={(value) => update("obtain", value)}
                      layout="compact"
                    />
                  </div>
                )}
                <div className="wiki-skin-sheet-field" role="group" aria-labelledby="skin-sheet-view">
                  <span id="skin-sheet-view">{viewLabel}</span>
                  <div className="wiki-skin-sheet-choices" data-count={views.length}>
                    {views.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={view === option.value}
                        onClick={() => setView(option.value)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </PublicFilterSheet>
          </div>
          {strip}
        </section>
      ) : (
        <section
          ref={pinned.bar}
          className="wiki-skin-toolbar"
          data-under-header
          aria-label={text("Bộ lọc trang phục", "Skin filters")}
        >
          <div className="wiki-skin-toolbar-row">
            {/* The list's name heads its filters, as the section above heads its row, and stays with them when pinned. */}
            <h2 className="wiki-skin-toolbar-title">
              {hasFilters ? text("Kết quả", "Results") : text("Tất cả trang phục", "All skins")}
              {hasFilters && <small>{skinCount.toLocaleString(locale)}</small>}
            </h2>
            {heroFilter(false)}
            {!!tiers.length && (
              <PictureFilter
                label={tierLabel}
                icon={<SkinIcon name="skinTier" size={16} />}
                chosen={
                  chosenTier && {
                    mark: <TierMark option={chosenTier} size={22} />,
                    name: tierName(chosenTier, text),
                    markOnly: chosenTier.kind === "rank",
                  }
                }
                value={tier}
                onChange={(value) => update("tier", value)}
              >
                {(pick) => <TierChoices options={tiers} value={tier} onChange={pick} layout="wide" />}
              </PictureFilter>
            )}
            {!!ways.length && (
              <PictureFilter
                label={obtainLabel}
                icon={<WikiIcon name="coins" size={16} />}
                chosen={
                  obtain ? { mark: <ObtainMark way={obtain} size={22} />, name: obtainName(obtain, text) } : undefined
                }
                value={obtain}
                onChange={(value) => update("obtain", value)}
              >
                {(pick) => <ObtainChoices options={ways} value={obtain} onChange={pick} layout="wide" />}
              </PictureFilter>
            )}
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="wiki-skin-sort"
                  data-active={view !== "hero" || undefined}
                  aria-label={`${viewLabel}: ${current.label}`}
                >
                  <SkinIcon name="sort" size={16} />
                  {current.label}
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" drawerTitle={viewLabel} className="wiki-skin-sort-menu">
                <div role="radiogroup" aria-labelledby="skin-sort-view">
                  <p id="skin-sort-view">{viewLabel}</p>
                  {views.map((option) => (
                    <label key={option.value}>
                      <input
                        type="radio"
                        name="skin-view"
                        checked={view === option.value}
                        onChange={() => setView(option.value)}
                      />
                      <span>
                        {option.label}
                        <small>{option.hint}</small>
                      </span>
                    </label>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
            {activeFilters > 1 && (
              <button
                type="button"
                className="wiki-skin-clear"
                onClick={() => {
                  onFiltersCleared()
                  clear()
                }}
              >
                <SkinIcon name="close" size={14} />
                {text("Xóa lọc", "Clear filters")}
              </button>
            )}
          </div>
          {strip}
        </section>
      )}
    </>
  )
}
