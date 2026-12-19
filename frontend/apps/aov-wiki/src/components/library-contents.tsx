import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useState, type ReactNode } from "react"
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@aov/ui/components/sheet"
import { WikiIcon } from "./wiki-icon"
import { useWikiContext, wikiText, useWikiText } from "../context/wiki-context"
import { LibraryNavigation } from "./library-navigation"
import { scrollFade } from "./scroll-fade"
import type { WikiSectionKey } from "../lib/wiki-sections"
import { SITE_NAME } from "../lib/seo/page-meta"
import "./library-contents.css"

/**
 * How a compact layout reaches every section: a button (the phone bar's by default, or `trigger`) and the full list in
 * a sheet.
 */
export function LibraryContents({ active, trigger }: { active?: WikiSectionKey; trigger?: ReactNode }) {
  const wide = usePageLayout() === "wide"
  const { locale } = useWikiContext()
  const t = useWikiText()
  const [open, setOpen] = useState(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        {trigger ?? (
          <button type="button" className="wiki-compact-button" aria-label={t("Mở mục lục", "Open contents")}>
            <WikiIcon name="sections" weight="bold" />
          </button>
        )}
      </SheetTrigger>
      <SheetContent side="right" className="wiki-library-sheet" showCloseButton={false}>
        <div className="wiki-library-sheet-heading">
          <SheetTitle>{t("Mục lục", "Contents")}</SheetTitle>
          <SheetDescription className="sr-only">
            {wikiText(locale, `Các danh mục của ${SITE_NAME}`, `${SITE_NAME} categories`)}
          </SheetDescription>
          {/* On a phone the sheet rises from the bottom and closes by a tap above it or a pull down: no X. */}
          {wide && (
            <SheetClose
              className="wiki-library-sheet-close"
              aria-label={wikiText(locale, "Đóng mục lục", "Close contents")}
            >
              <WikiIcon name="close" size={20} />
            </SheetClose>
          )}
        </div>
        <div ref={scrollFade} className="wiki-library-sheet-scroll wiki-scroll-fade">
          <LibraryNavigation active={active} onNavigate={() => setOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  )
}
