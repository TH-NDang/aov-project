import type { RefObject } from "react"
import type { PageLayout } from "@aov/ui/hooks/use-page-layout"
import { skinId } from "../../components/skin-preview"
import { useWikiContext, useWikiText, wikiText } from "../../context/wiki-context"
import type { SkinEntry, SkinGroup } from "../../lib/skin-api"
import { revealedSections, type SkinSection } from "../../lib/skin-sections"
import { HeroSkinGroup, SkinCard, skinEstimate } from "./skin-cards"
import { SkinSectionHead, type SectionMode } from "./skin-jump"
import { SkinGridSkeleton } from "./skin-loading"

/**
 * How the skins the filters leave are laid out: a row for each hero, one grid across heroes, every skin in sections
 * of one month of release, one rank or one letter, or the hero rows in sections of one letter.
 */
export type SkinListing =
  | { kind: "rows"; groups: SkinEntry[][] }
  | { kind: "grid"; skins: SkinEntry[] }
  | { kind: "skin-sections"; mode: SectionMode; sections: SkinSection<SkinEntry>[] }
  | { kind: "hero-sections"; sections: SkinSection<SkinEntry[]>[] }

/** What the filters leave, laid out as the reader chose; or why there is nothing to show. */
export function SkinResults({
  state,
  listing,
  empty,
  themes,
  revealed,
  layout,
  columns,
  hasFilters,
  bareHero,
  expanded,
  focusNext,
  retrying,
  onRetry,
  onClearFilters,
  onFold,
  onOpen,
}: {
  state: "loading" | "error" | "ready"
  listing: SkinListing
  empty: boolean
  /** The theme groups, to name the theme of a skin placed at its estimated rank. */
  themes: readonly SkinGroup[]
  /** How many skins (in a grid or sections of skins) or heroes (in rows) are drawn so far. */
  revealed: number
  layout: PageLayout
  columns: number
  hasFilters: boolean
  /** The name of the hero picked in the filter when it has no skin at all, so the empty list says why. */
  bareHero?: string
  expanded: ReadonlySet<string>
  /** The control to focus once the press that removed the last one has been drawn. */
  focusNext: RefObject<string | null>
  retrying: boolean
  onRetry: () => void
  onClearFilters: () => void
  onFold: (heroId: string, folded: boolean) => void
  onOpen: (skin: SkinEntry) => void
}) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  if (state === "loading") return <SkinGridSkeleton />
  if (state === "error")
    return (
      <div className="wiki-skin-state wiki-mascot-state" role="status">
        <h2>{text("Chưa tải được trang phục", "Skins could not be loaded")}</h2>
        <p>{text("Vui lòng kiểm tra kết nối và thử lại.", "Check your connection and try again.")}</p>
        <button type="button" onClick={onRetry} disabled={retrying}>
          {wikiText(locale, "Thử lại", "Retry")}
        </button>
      </div>
    )
  if (empty && bareHero)
    return (
      <div className="wiki-skin-state wiki-mascot-state" role="status">
        <h2>{text(`${bareHero} chưa có trang phục`, `${bareHero} has no skins yet`)}</h2>
        <p>{text("Chọn tướng khác hoặc xem mọi trang phục.", "Pick another hero or see every skin.")}</p>
        <button type="button" onClick={onClearFilters}>
          {text("Xem mọi trang phục", "See every skin")}
        </button>
      </div>
    )
  if (empty)
    return (
      <div className="wiki-skin-state wiki-mascot-state" role="status">
        <h2>
          {hasFilters
            ? text("Không tìm thấy trang phục phù hợp", "No matching skins")
            : text("Chưa có trang phục tại mốc này", "No skins for this scope")}
        </h2>
        <p>
          {hasFilters
            ? text("Thử tên khác hoặc bỏ bớt điều kiện lọc.", "Try another name or fewer filters.")
            : text("Các trang phục đã công bố sẽ xuất hiện tại đây.", "Published skins will appear here.")}
        </p>
        {hasFilters && (
          <button type="button" onClick={onClearFilters}>
            {text("Xóa bộ lọc", "Clear filters")}
          </button>
        )}
      </div>
    )

  function heroRow(group: SkinEntry[], only: boolean, nested = false) {
    const heroId = group[0].heroId
    const rowId = CSS.escape(`skin-row-${heroId}`)
    return (
      <HeroSkinGroup
        key={heroId}
        skins={group}
        layout={layout}
        columns={columns}
        whole={only}
        counted={!only || (layout === "compact" && !hasFilters)}
        nested={nested}
        themes={themes}
        expanded={expanded.has(heroId)}
        onExpand={() => {
          focusNext.current = `[data-skin-card="${CSS.escape(skinId(group[columns - 1]))}"]`
          onFold(heroId, false)
        }}
        onCollapse={() => {
          focusNext.current = `#${rowId} > .wiki-skin-more`
          onFold(heroId, true)
        }}
        onOpen={onOpen}
      />
    )
  }

  switch (listing.kind) {
    case "grid":
      return (
        <section className="wiki-skin-grid" aria-label={text("Trang phục phù hợp", "Matching skins")}>
          {listing.skins.slice(0, revealed).map((skin) => (
            <SkinCard key={skinId(skin)} skin={skin} showHero onOpen={onOpen} />
          ))}
        </section>
      )
    case "rows":
      return (
        <div className="wiki-skin-groups">
          {listing.groups.slice(0, revealed).map((group) => heroRow(group, listing.groups.length === 1))}
        </div>
      )
    case "skin-sections": {
      const whole = new Map(listing.sections.map((section) => [section.key, section.items.length]))
      return (
        <div className="wiki-skin-sections">
          {revealedSections(listing.sections, revealed).map((section) => (
            <section key={section.key} className="wiki-skin-section" aria-labelledby={`skin-section-${section.key}`}>
              <SkinSectionHead
                id={`skin-section-${section.key}`}
                sectionKey={section.key}
                mode={listing.mode}
                count={whole.get(section.key) ?? section.items.length}
                unit="skins"
              />
              <div className="wiki-skin-grid">
                {section.items.map((skin) => (
                  <SkinCard
                    key={skinId(skin)}
                    skin={skin}
                    showHero
                    estimate={listing.mode === "tier" ? skinEstimate(skin, themes, text) : undefined}
                    onOpen={onOpen}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )
    }
    case "hero-sections": {
      const whole = new Map(listing.sections.map((section) => [section.key, section.items.length]))
      const only = listing.sections.length === 1 && listing.sections[0].items.length === 1
      return (
        <div className="wiki-skin-sections">
          {revealedSections(listing.sections, revealed).map((section) => (
            <section key={section.key} className="wiki-skin-section" aria-labelledby={`skin-section-${section.key}`}>
              <SkinSectionHead
                id={`skin-section-${section.key}`}
                sectionKey={section.key}
                mode="letter"
                count={whole.get(section.key) ?? section.items.length}
                unit="heroes"
              />
              <div className="wiki-skin-groups">{section.items.map((group) => heroRow(group, only, true))}</div>
            </section>
          ))}
        </div>
      )
    }
  }
}
