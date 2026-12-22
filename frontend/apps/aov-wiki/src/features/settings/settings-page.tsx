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
 * The game's Settings menu shown as an exhibition (`/settings`, `/settings/controls`): every tab as the game orders
 * it, each setting with what it does, its pictures and the game's own words, to read rather than to set. Every piece
 * has its own address to copy or share.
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
    if (!target || !tab) return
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
      {tab ? <SettingsTabView key={tab.key} tab={tab} target={target} /> : <SettingsOverview />}
    </div>
  )
}
