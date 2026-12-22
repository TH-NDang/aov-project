import { Link } from "react-router"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { settingsPath, tabOfSetting } from "../../lib/game-settings/settings-catalog"
import type { SettingAdvice } from "../../lib/game-settings/settings-needs"
import type { Setting } from "../../lib/game-settings/settings-types"
import { OptionChips } from "./setting-glance"
import "./setting-taste.css"

/**
 * The settings that are down to habit, as a plain list two to a row: each name leads to its place on its tab, with
 * the tab's name, its choices (the game's default ticked), and what to know about it in a line where there is one.
 */
export function SettingTaste({
  entries,
  target,
}: {
  entries: readonly { advice: SettingAdvice; setting: Setting }[]
  target: string | undefined
}) {
  const text = useWikiText()
  const { href } = useWikiContext()
  return (
    <ul className="wiki-setting-taste">
      {entries.map(({ advice, setting }) => {
        const tab = tabOfSetting(setting)
        const line = advice.why ?? setting.explain
        return (
          <li key={setting.key} id={setting.key} data-current={target === setting.key || undefined}>
            <div className="wiki-setting-taste-head">
              <Link to={href(`${settingsPath(tab.key)}#${setting.key}`)}>{text(...setting.name)}</Link>
              <small>{text(...tab.name)}</small>
            </div>
            <OptionChips setting={setting} />
            {line && <p>{text(...line)}</p>}
          </li>
        )
      })}
    </ul>
  )
}
