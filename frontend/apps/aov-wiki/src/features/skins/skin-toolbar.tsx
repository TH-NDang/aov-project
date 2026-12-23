import { useState, type ReactNode } from "react"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import type { PageLayout } from "@aov/ui/hooks/use-page-layout"
import { SkinIcon } from "../../components/skin-icon"
import {
  usePinnedFilterBar,
  WikiFilterBar,
  WikiFilterChoices,
  WikiFilterClear,
  WikiFilterField,
  WikiFilterSheet,
} from "../../components/wiki-filter-bar"
import { raiseHeaderTitle, useLendHeaderTitle } from "../../components/wiki-header-title"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import type { MarketMark } from "../../lib/skin-markets"
import type { SkinView } from "../../lib/skin-sections"
import type { ObtainWay, TierOption } from "../../lib/skin-tiers"
import { HeroFilter, type FilterOption } from "./skin-filters"
import { marketMarkName } from "../../components/skin-markets"
import {
  MarketChoices,
  MarketMarkIcon,
  ObtainChoices,
  ObtainMark,
  PictureFilter,
  TierChoices,
  TierMark,
  obtainName,
  tierName,
} from "./skin-tier-picker"
import type { SkinFilters } from "./use-skin-filters"

/** The ways to lay the collection out, with a line on what each puts first. */
function skinViews(
  text: ReturnType<typeof useWikiText>,
): { value: SkinView; label: string; short: string; hint: string }[] {
  return [
    {
      value: "hero",
      label: text("Theo tướng", "By hero"),
      short: text("Theo tướng", "By hero"),
      hint: text("Tướng nhiều trang phục trước", "Heroes with most skins first"),
    },
    {
      value: "release",
      label: text("Ngày ra mắt", "Release date"),
      short: text("Mới ra mắt", "Newest"),
      hint: text("Từng tháng, mới ra mắt trước", "Month by month, newest first"),
    },
    {
      value: "hero-name",
      label: text("Tên tướng A–Z", "Hero name A–Z"),
      short: text("Tướng A–Z", "Hero A–Z"),
      hint: text("Tướng theo chữ cái", "Heroes by letter"),
    },
    {
      value: "tier",
      label: text("Theo bậc", "By tier"),
      short: text("Theo bậc", "By tier"),
      hint: text("Mọi trang phục, bậc cao trước", "Every skin, finest first"),
    },
    {
      value: "name",
      label: text("Tên trang phục A–Z", "Skin name A–Z"),
      short: text("Tên A–Z", "Name A–Z"),
      hint: text("Mọi trang phục theo chữ cái", "Every skin by letter"),
    },
  ]
}

/**
 * The filters, pinned under the header: on wide screens the list's name, then the hero list, the tier,
 * way-to-obtain and region pickers, the view and a way to clear them all; on phones the Wiki's filter bar with the same ones, each
 * opening its own sheet, whose list name rises into the header once the bar pins. A view in sections adds a row of its
 * letters or ranks under them. Finding a skin by name is the header search's job.
 */
export function SkinToolbar({
  layout,
  filters,
  heroes,
  heroCounts,
  freshHeroes,
  tiers,
  ways,
  marketMarks,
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
  /** The market marks some skin carries; while none does, the region filter stays away. */
  marketMarks: MarketMark[]
  /** How many skins the filters leave. */
  skinCount: number
  /** The row of letters or ranks of a view in sections, pinned with the filters. */
  strip?: ReactNode
  /** Before a control that removes itself is pressed, so the focus has somewhere to go. */
  onFiltersCleared: () => void
}) {
  const text = useWikiText()
  const { locale, region } = useWikiContext()
  const compact = layout === "compact"
  const [sheet, setSheet] = useState<"tier" | "obtain" | "market" | "view" | null>(null)
  const pinned = usePinnedFilterBar(true, compact ? raiseHeaderTitle : undefined, layout)
  const { hero, tier, obtain, market, view, activeFilters, hasFilters, update, pathWith, setView, clear } = filters
  useLendHeaderTitle(
    hasFilters ? text("Kết quả", "Results") : text("Tất cả trang phục", "All skins"),
    skinCount.toLocaleString(locale),
  )
  const views = skinViews(text)
  const viewLabel = text("Xếp theo", "Arrange by")
  const current = views.find((option) => option.value === view) ?? views[0]

  const tierLabel = text("Bậc", "Tier")
  const obtainLabel = text("Cách sở hữu", "How to get")
  const marketLabel = text("Khu vực", "Region")
  const heroFilter = (field: boolean) => (
    <HeroFilter
      field={field}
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
  const close = (open: boolean) => !open && setSheet(null)
  // A tier, a way or a region is one choice: picking it applies it and closes the sheet.
  const choose = (key: "tier" | "obtain" | "market") => (value: string) => {
    update(key, value)
    setSheet(null)
  }
  const shown = text(
    `Xem ${skinCount.toLocaleString(locale)} trang phục`,
    `Show ${skinCount.toLocaleString(locale)} ${skinCount === 1 ? "skin" : "skins"}`,
  )

  return (
    <>
      <span ref={pinned.marker} className="wiki-skin-toolbar-marker" aria-hidden="true" />
      {compact ? (
        <>
          <WikiFilterBar ref={pinned.bar} label={text("Bộ lọc trang phục", "Skin filters")} below={strip}>
            {heroFilter(true)}
            {!!tiers.length && (
              <WikiFilterField
                mark={chosenTier ? <TierMark option={chosenTier} size={18} /> : <SkinIcon name="skinTier" size={16} />}
                name={chosenTier ? tierName(chosenTier, text) : tierLabel}
                markOnly={chosenTier?.kind === "rank"}
                chosen={!!tier}
                aria-expanded={sheet === "tier"}
                onClick={() => setSheet("tier")}
              />
            )}
            {!!ways.length && (
              <WikiFilterField
                mark={obtain ? <ObtainMark way={obtain} size={18} /> : <WikiIcon name="coins" size={16} />}
                name={obtain ? obtainName(obtain, text) : text("Sở hữu", "Get")}
                chosen={!!obtain}
                aria-expanded={sheet === "obtain"}
                onClick={() => setSheet("obtain")}
              />
            )}
            {/* Its picture alone: the row has no room for a fifth name. */}
            {!!marketMarks.length && (
              <WikiFilterField
                mark={market ? <MarketMarkIcon mark={market} size={16} /> : <WikiIcon name="globe" size={16} />}
                name={market ? marketMarkName(market, region, text) : marketLabel}
                markOnly
                chosen={!!market}
                aria-expanded={sheet === "market"}
                onClick={() => setSheet("market")}
              />
            )}
            <WikiFilterField
              mark={<SkinIcon name="sort" size={16} />}
              name={current.short}
              aria-label={`${viewLabel}: ${current.label}`}
              aria-expanded={sheet === "view"}
              onClick={() => setSheet("view")}
            />
            {hasFilters && (
              <WikiFilterClear
                onClick={() => {
                  onFiltersCleared()
                  clear()
                }}
              />
            )}
          </WikiFilterBar>
          <WikiFilterSheet
            open={sheet === "tier"}
            onOpenChange={close}
            title={tierLabel}
            onClear={() => update("tier", "")}
            canClear={!!tier}
            show={shown}
          >
            <TierChoices options={tiers} value={tier} onChange={choose("tier")} layout="compact" />
          </WikiFilterSheet>
          <WikiFilterSheet
            open={sheet === "obtain"}
            onOpenChange={close}
            title={obtainLabel}
            onClear={() => update("obtain", "")}
            canClear={!!obtain}
            show={shown}
          >
            <ObtainChoices options={ways} value={obtain} onChange={choose("obtain")} layout="compact" />
          </WikiFilterSheet>
          <WikiFilterSheet
            open={sheet === "market"}
            onOpenChange={close}
            title={marketLabel}
            onClear={() => update("market", "")}
            canClear={!!market}
            show={shown}
          >
            <MarketChoices options={marketMarks} value={market} onChange={choose("market")} layout="compact" />
          </WikiFilterSheet>
          <WikiFilterSheet open={sheet === "view"} onOpenChange={close} title={viewLabel}>
            <WikiFilterChoices
              label={viewLabel}
              options={views.map(({ value, label, hint }) => ({ value, label, hint }))}
              value={view}
              onChoose={(value) => {
                setView(value)
                setSheet(null)
              }}
            />
          </WikiFilterSheet>
        </>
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
            {!!marketMarks.length && (
              <PictureFilter
                label={marketLabel}
                icon={<WikiIcon name="globe" size={16} />}
                chosen={
                  market
                    ? {
                        mark: <MarketMarkIcon mark={market} size={16} />,
                        name: marketMarkName(market, region, text),
                      }
                    : undefined
                }
                value={market}
                onChange={(value) => update("market", value)}
              >
                {(pick) => <MarketChoices options={marketMarks} value={market} onChange={pick} layout="wide" />}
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
