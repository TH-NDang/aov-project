import type { CSSProperties } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useWikiContext, wikiText } from "../../context/wiki-context"
import { SkinShowcase } from "./skin-showcase"
import { useSkinColumns } from "./skin-columns"
import "./skin-directory.css"
import "./skin-loading.css"

/** Heroes' rows in the shape the loaded page has: a name, then one row of cards. */
function SkinRowsSkeleton({ rows }: { rows: number }) {
  const columns = useSkinColumns()
  const strip = usePageLayout() === "compact"
  return Array.from({ length: rows }, (_, row) => (
    <div key={row} aria-hidden="true">
      <div className="wiki-skin-group-heading">
        <span className="wiki-skeleton wiki-skin-heading-skeleton" />
      </div>
      <div className={strip ? "wiki-skin-strip" : "wiki-skin-grid"}>
        {Array.from({ length: strip ? columns + 1 : columns }, (_, index) => (
          <span className="wiki-skin-slot" key={index}>
            <span className="wiki-skin-rail" />
            <span className="wiki-skin-card wiki-skeleton" />
          </span>
        ))}
      </div>
    </div>
  ))
}

/** Three heroes' rows in the shape the loaded page has: a name, then one row of cards. */
export function SkinGridSkeleton() {
  const { locale } = useWikiContext()
  const message = wikiText(locale, "Đang tải trang phục…", "Loading skins…")
  return (
    <div className="wiki-skin-groups" role="status" aria-label={message} aria-busy="true">
      <span className="sr-only">{message}</span>
      <SkinRowsSkeleton rows={3} />
    </div>
  )
}

/**
 * What holds the place of the skins still to come at the end of the list: two heroes' rows, or two lines of cards
 * where the list is one grid. A reader who scrolls faster than the rows are drawn sees them on their way.
 */
export function SkinMorePlaceholder({ cards }: { cards: boolean }) {
  const columns = useSkinColumns()
  return cards ? (
    <div className="wiki-skin-grid wiki-skin-more-cards">
      {Array.from({ length: columns * 2 }, (_, index) => (
        <span className="wiki-skin-card wiki-skeleton" key={index} />
      ))}
    </div>
  ) : (
    <div className="wiki-skin-groups wiki-skin-more-rows">
      <SkinRowsSkeleton rows={2} />
    </div>
  )
}

/** Shown while the page's own script loads. */
export function SkinDirectoryLoading() {
  const { locale } = useWikiContext()
  const columns = useSkinColumns()
  const compact = usePageLayout() === "compact"
  const message = wikiText(locale, "Đang tải trang phục…", "Loading skins…")
  return (
    <div className="wiki-skin-directory" style={{ "--skin-columns": columns } as CSSProperties} aria-busy="true">
      <SkinShowcase />
      <p className="sr-only">{message}</p>
      <div
        className={compact ? "wiki-skin-toolbar wiki-skin-toolbar-compact" : "wiki-skin-toolbar"}
        data-under-header
        aria-hidden="true"
      >
        <div className="wiki-skin-toolbar-row">
          {!compact && (
            <span className="wiki-skin-toolbar-title">{wikiText(locale, "Tất cả trang phục", "All skins")}</span>
          )}
          <span className="wiki-skin-filter wiki-skeleton" />
          {compact ? (
            <span className="wiki-skin-sheet-skeleton wiki-skeleton" />
          ) : (
            <>
              <span className="wiki-skin-filter wiki-skeleton" />
              <span className="wiki-skin-filter wiki-skeleton" />
            </>
          )}
        </div>
      </div>
      {compact && <div className="wiki-skin-status" aria-hidden="true" />}
      <SkinGridSkeleton />
    </div>
  )
}
