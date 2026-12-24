import { useEffect } from "react"
import { useLocation, useParams } from "react-router"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { ALL_SETTINGS } from "../../lib/game-settings/settings-catalog"
import { SET_SEGMENT, topicBySegment } from "../../lib/game-settings/settings-topics"
import { notFoundMeta } from "../../lib/seo/page-meta"
import { usePageHead } from "../../lib/seo/use-page-head"
import { CatalogHeading } from "../../layout/catalog-heading"
import { SECTION_NAMES } from "../../lib/wiki-sections"
import { SettingsOverview } from "./settings-overview"
import { SettingsSetView } from "./settings-set-view"
import { SettingsStrip } from "./settings-strip"
import { SettingsTopicView } from "./settings-topic-view"
import "./settings-page.css"

/**
 * The game's Settings menu shown to read rather than to set: first sorted by what the reader needs (`/settings`), then
 * gathered by topic, the settings that go together side by side wherever the game keeps them (`/settings/aim`), each
 * with what it does, its pictures, the game's own words and its place in the game's menu. Every setting has its own
 * address to share. The last tab is the reader's own set, to send many settings at once (`/settings/set`).
 */
export function SettingsPage() {
  const { tab: segment } = useParams()
  const { hash } = useLocation()
  const { locale } = useWikiContext()
  const text = useWikiText()
  const isSet = segment === SET_SEGMENT
  const topic = topicBySegment(segment)
  const unknown = segment !== undefined && !topic && !isSet
  usePageHead(unknown ? notFoundMeta(locale, `/settings/${encodeURIComponent(segment)}`, "settings") : null)

  const target = hash ? decodeURIComponent(hash.slice(1)) : undefined
  useEffect(() => {
    if (!target) return
    // The app returns to the top of the page on every new address after this runs; the piece is shown once it has.
    const frame = requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView({ block: "center" }))
    return () => cancelAnimationFrame(frame)
  }, [target, topic])

  return (
    <div className="wiki-settings-page">
      <CatalogHeading title={text(...SECTION_NAMES.settings)} count={ALL_SETTINGS.length} />
      <SettingsStrip current={isSet ? "set" : (topic?.key ?? "suggestions")} />
      {unknown && (
        <p role="status" className="wiki-settings-notice">
          {text(
            "Không có chủ đề cài đặt này. Xem các chủ đề bên dưới.",
            "There is no such settings topic. See the topics below.",
          )}
        </p>
      )}
      {isSet ? (
        <SettingsSetView />
      ) : topic ? (
        <SettingsTopicView key={topic.key} topic={topic} target={target} />
      ) : (
        <SettingsOverview target={target} />
      )}
    </div>
  )
}
