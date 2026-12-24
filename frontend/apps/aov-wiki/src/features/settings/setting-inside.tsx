import { useWikiText } from "../../context/wiki-context"
import type { Setting } from "../../lib/game-settings/settings-types"
import { OptionChips, ScaleSteps } from "./setting-glance"
import { GameQuote } from "./setting-notes"
import "./setting-inside.css"

/**
 * The settings that belong to a piece, as the game draws them under it with a small diamond: a small card each with
 * its name, its options at a glance and what it does.
 */
export function SettingInside({ settings, target }: { settings: readonly Setting[]; target: string | undefined }) {
  const text = useWikiText()
  if (!settings.length) return null
  return (
    <div className="wiki-setting-inside">
      <p className="wiki-setting-inside-title">{text("Bên trong", "Inside")}</p>
      <ul className="wiki-setting-inside-list">
        {settings.map((setting) => (
          <li
            key={setting.key}
            id={setting.key}
            className="wiki-setting-inside-item"
            data-current={target === setting.key || undefined}
          >
            <strong className="wiki-setting-inside-name">
              <i aria-hidden="true" />
              {text(...setting.name)}
            </strong>
            {setting.kind === "scale" ? <ScaleSteps options={setting.options} /> : <OptionChips setting={setting} />}
            {setting.explain && <p className="wiki-setting-inside-explain">{text(...setting.explain)}</p>}
            {setting.hint && <GameQuote hint={setting.hint} />}
          </li>
        ))}
      </ul>
    </div>
  )
}
