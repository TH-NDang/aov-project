import { Link } from "react-router"
import { useWikiText } from "../../context/wiki-context"
import { settingsPath } from "../../lib/game-settings/settings-catalog"
import { setupRows, valueWords, type Setup } from "../../lib/game-settings/settings-setup"
import "./setup-summary.css"

/** A setup tab by tab: each setting picked, linked to its place on the page, with its value as a chip. */
export function SetupSummary({
  setup,
  to,
  onFollow,
}: {
  setup: Setup
  to: (path: string) => string
  /** Called when a link is followed, so a sheet around the summary can close. */
  onFollow?: () => void
}) {
  const text = useWikiText()
  return (
    <div className="wiki-setup-summary">
      {setupRows(setup).map(({ tab, rows }) => (
        <section key={tab.key}>
          <h3>
            <Link to={to(settingsPath(tab.key))} onClick={onFollow}>
              {text(...tab.name)}
            </Link>
          </h3>
          <ul>
            {rows.map(({ setting, value }) => (
              <li key={setting.n}>
                <Link to={to(`${settingsPath(tab.key)}#${setting.key}`)} onClick={onFollow}>
                  {text(...setting.name)}
                </Link>
                <span className="wiki-setup-value">{text(...valueWords(setting, value))}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
