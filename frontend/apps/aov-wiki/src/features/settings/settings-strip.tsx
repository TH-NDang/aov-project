import { Link } from "react-router"
import { useWikiText } from "../../context/wiki-context"
import { SETTINGS_TABS, settingsPath } from "../../lib/game-settings/settings-catalog"
import { tabCounts, type Setup } from "../../lib/game-settings/settings-setup"
import type { SettingsTabKey } from "../../lib/game-settings/settings-types"
import "./settings-strip.css"

/**
 * The tabs of the game's Settings menu in its order, after the overview, as a bar that stays under the header while
 * the page scrolls. Each tab says how many of its settings the setup picks. On phones the bar scrolls sideways.
 */
export function SettingsStrip({
  current,
  setup,
  to,
}: {
  current: SettingsTabKey | undefined
  setup: Setup
  to: (path: string) => string
}) {
  const text = useWikiText()
  return (
    <nav className="wiki-settings-strip" aria-label={text("Các mục cài đặt", "Settings tabs")}>
      <ul>
        <li>
          <Link to={to(settingsPath())} aria-current={current ? undefined : "page"}>
            {text("Tổng quan", "Overview")}
          </Link>
        </li>
        {SETTINGS_TABS.map((tab) => {
          const { picked, total } = tabCounts(setup, tab.key)
          return (
            <li key={tab.key}>
              <Link to={to(settingsPath(tab.key))} aria-current={tab.key === current ? "page" : undefined}>
                {text(...tab.name)}
                {picked > 0 && (
                  <small aria-label={text(`đã chọn ${picked} trên ${total}`, `${picked} of ${total} picked`)}>
                    {picked}
                  </small>
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
