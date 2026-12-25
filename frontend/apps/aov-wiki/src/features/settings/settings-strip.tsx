import { useLayoutEffect, useRef } from "react"
import { Link } from "react-router"
import { GlideMark } from "../../components/glide-mark"
import { WikiIcon, type WikiIconName } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import {
  SETTINGS_TOPICS,
  settingsPath,
  settingsSetPath,
  type SettingsTopicKey,
} from "../../lib/game-settings/settings-topics"
import "./settings-strip.css"

/** What the strip can show: the suggestions, a topic, or the reader's own set. */
export type SettingsView = "suggestions" | SettingsTopicKey | "set"

const TOPIC_ICONS: Record<SettingsTopicKey, WikiIconName> = {
  controls: "gamepad",
  pictureNetwork: "screen",
  privacy: "lock",
}

/** Marks the ends of the bar that hide tabs, which then fade out. */
function markEdges(row: HTMLElement) {
  row.toggleAttribute("data-before", row.scrollLeft > 2)
  row.toggleAttribute("data-after", row.scrollLeft + row.clientWidth < row.scrollWidth - 2)
}

/**
 * The page's tabs, as a flat bar that stays under the header while the page scrolls: the suggestions (the settings
 * sorted by need), the topics, then, apart at the end, the reader's own set to send. A straight line glides under
 * the tab being read (the owner's taste for tabs, 23/12/2026). Phones scroll the bar sideways and keep the tab being
 * read in sight.
 */
export function SettingsStrip({ current }: { current: SettingsView }) {
  const text = useWikiText()
  const { href } = useWikiContext()
  const row = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const element = row.current
    const chosen = element?.querySelector<HTMLElement>("[aria-current]")
    if (element && chosen && element.scrollWidth > element.clientWidth)
      element.scrollTo({ left: chosen.offsetLeft - (element.clientWidth - chosen.offsetWidth) / 2 })
  }, [current])
  useLayoutEffect(() => {
    const element = row.current
    if (!element) return
    const resize = new ResizeObserver(() => markEdges(element))
    resize.observe(element)
    return () => resize.disconnect()
  }, [])
  const tab = (view: SettingsView, path: string, icon: WikiIconName, name: string, apart?: boolean) => (
    <Link
      key={view}
      to={href(path)}
      className="wiki-settings-tab"
      data-apart={apart || undefined}
      aria-current={view === current ? "page" : undefined}
    >
      <WikiIcon name={icon} size={18} />
      <span>{name}</span>
    </Link>
  )
  return (
    <nav className="wiki-settings-strip" aria-label={text("Chủ đề cài đặt", "Settings topics")}>
      <div ref={row} className="wiki-settings-strip-row" onScroll={(event) => markEdges(event.currentTarget)}>
        <GlideMark className="wiki-settings-strip-mark tab-line" chosen={current} />
        {tab("suggestions", settingsPath(), "bulb", text("Gợi ý", "Suggestions"))}
        {SETTINGS_TOPICS.map((topic) =>
          tab(topic.key, settingsPath(topic.key), TOPIC_ICONS[topic.key], text(...topic.name)),
        )}
        {tab("set", settingsSetPath, "settings", text("Bộ cài đặt", "My setup"), true)}
      </div>
    </nav>
  )
}
