import { useEffect } from "react"
import { useLocation, useParams } from "react-router"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { ALL_SETTINGS, tabBySegment } from "../../lib/game-settings/settings-catalog"
import { notFoundMeta } from "../../lib/seo/page-meta"
import { usePageHead } from "../../lib/seo/use-page-head"
import { CatalogHeading } from "../../layout/catalog-heading"
import { SECTION_NAMES } from "../../lib/wiki-sections"
import { SettingsOverview } from "./settings-overview"
import { SettingsStrip } from "./settings-strip"
import { SettingsTabView } from "./settings-tab-view"
import "./settings-page.css"

/**
 * The game's Settings menu shown as an exhibition, to read rather than to set: first sorted by what the reader needs
 * (`/settings`), then tab by tab as the game orders it (`/settings/controls`), each setting with what it does, its
 * pictures and the game's own words. Every piece has its own address to share.
 */
export function SettingsPage() {
  const { tab: segment } = useParams()
  const { hash } = useLocation()
  const { locale } = useWikiContext()
  const text = useWikiText()
  const tab = tabBySegment(segment)
  const unknown = segment !== undefined && !tab
  usePageHead(unknown ? notFoundMeta(locale, `/settings/${encodeURIComponent(segment)}`, "settings") : null)

  const target = hash ? decodeURIComponent(hash.slice(1)) : undefined
  useEffect(() => {
    if (!target) return
    // The app returns to the top of the page on every new address after this runs; the piece is shown once it has.
    const frame = requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView({ block: "center" }))
    return () => cancelAnimationFrame(frame)
  }, [target, tab])

  return (
    <div className="wiki-settings-page">
      <CatalogHeading title={text(...SECTION_NAMES.settings)} count={ALL_SETTINGS.length} />
      <SettingsStrip current={tab?.key} />
      {unknown && (
        <p role="status" className="wiki-settings-notice">
          {text(
            "Không có mục cài đặt này. Xem các mục bên dưới.",
            "There is no such settings tab. See the tabs below.",
          )}
        </p>
      )}
      {tab ? <SettingsTabView key={tab.key} tab={tab} target={target} /> : <SettingsOverview target={target} />}
    </div>
  )
}
