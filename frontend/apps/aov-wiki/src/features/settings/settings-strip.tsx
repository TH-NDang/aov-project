import { Link } from "react-router"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { SETTINGS_TABS, settingsPath } from "../../lib/game-settings/settings-catalog"
import type { SettingsTabKey } from "../../lib/game-settings/settings-types"
import "./settings-strip.css"

/**
 * The settings sorted by need, then the tabs of the game's Settings menu in its order, as a bar that stays under the
 * header while the page scrolls. On phones the bar scrolls sideways.
 */
export function SettingsStrip({ current }: { current: SettingsTabKey | undefined }) {
  const text = useWikiText()
  const { href } = useWikiContext()
  return (
    <nav className="wiki-settings-strip" aria-label={text("Các mục cài đặt", "Settings tabs")}>
      <ul>
        <li>
          <Link to={href(settingsPath())} aria-current={current ? undefined : "page"}>
            {text("Theo nhu cầu", "By need")}
          </Link>
        </li>
        {SETTINGS_TABS.map((tab) => (
          <li key={tab.key}>
            <Link to={href(settingsPath(tab.key))} aria-current={tab.key === current ? "page" : undefined}>
              {text(...tab.name)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
