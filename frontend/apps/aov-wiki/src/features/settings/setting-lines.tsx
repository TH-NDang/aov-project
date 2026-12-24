import { isEnglishLocale } from "@aov/ui/lib/locale-text"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { exhibitSummary } from "../../lib/game-settings/settings-share"
import { menuTabOf } from "../../lib/game-settings/settings-topics"
import type { Setting } from "../../lib/game-settings/settings-types"
import { ExhibitActions } from "./exhibit-actions"
import { NeedTag } from "./need-tag"
import { OptionChips } from "./setting-glance"
import "./setting-lines.css"

function IndexLine({
  setting,
  address,
  target,
  place,
  under = false,
}: {
  setting: Setting
  address: string
  target: string | undefined
  place: boolean
  under?: boolean
}) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const name = text(...setting.name)
  return (
    <div className="wiki-setting-line" id={setting.key} data-current={target === setting.key || undefined}>
      <span className="wiki-setting-line-name">
        {under && <i aria-hidden="true" />}
        {name}
        {place && !under && <small className="wiki-setting-line-place">{text(...menuTabOf(setting.key).name)}</small>}
        {import.meta.env.DEV && setting.hintUnread && (
          <small className="wiki-setting-line-unread">{text("? chưa chép", "? not copied")}</small>
        )}
        <NeedTag settingKey={setting.key} />
      </span>
      <ExhibitActions name={name} address={address} summary={exhibitSummary(setting, isEnglishLocale(locale))} />
      {setting.kind !== "toggle" && (
        <div className="wiki-setting-line-options">
          <OptionChips setting={setting} />
        </div>
      )}
    </div>
  )
}

/**
 * A run of settings with nothing to show but their name and options: a short line each, the options under the name,
 * the settings inside one indented under it with the game's diamond. On wide screens the lines stand in two columns.
 */
export function SettingLines({
  settings,
  insideOf,
  addressOf,
  target,
  place,
}: {
  settings: readonly Setting[]
  insideOf: (key: string) => readonly Setting[]
  addressOf: (key: string) => string
  target: string | undefined
  /** Whether each line names the game's tab that keeps it. */
  place: boolean
}) {
  return (
    <ul className="wiki-setting-lines" data-count={settings.length}>
      {settings.map((setting) => (
        <li key={setting.key} className="wiki-setting-lines-item">
          <IndexLine setting={setting} address={addressOf(setting.key)} target={target} place={place} />
          {insideOf(setting.key).map((child) => (
            <IndexLine
              key={child.key}
              setting={child}
              address={addressOf(child.key)}
              target={target}
              place={false}
              under
            />
          ))}
        </li>
      ))}
    </ul>
  )
}
