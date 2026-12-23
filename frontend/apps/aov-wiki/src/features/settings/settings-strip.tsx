import { Link } from "react-router"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { SETTINGS_TOPICS, settingsPath, type SettingsTopicKey } from "../../lib/game-settings/settings-topics"
import "./settings-strip.css"

/**
 * The suggestions (the settings sorted by need), then the page's topics, as a bar that stays under the header while the page scrolls.
 * On phones the bar scrolls sideways.
 */
export function SettingsStrip({ current }: { current: SettingsTopicKey | undefined }) {
  const text = useWikiText()
  const { href } = useWikiContext()
  return (
    <nav className="wiki-settings-strip" aria-label={text("Chủ đề cài đặt", "Settings topics")}>
      <ul>
        <li>
          <Link to={href(settingsPath())} aria-current={current ? undefined : "page"}>
            {text("Gợi ý", "Suggestions")}
          </Link>
        </li>
        {SETTINGS_TOPICS.map((topic) => (
          <li key={topic.key}>
            <Link to={href(settingsPath(topic.key))} aria-current={topic.key === current ? "page" : undefined}>
              {text(...topic.name)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
