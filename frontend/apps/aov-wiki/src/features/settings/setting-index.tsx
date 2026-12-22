import { isEnglishLocale } from "@aov/ui/lib/locale-text"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import type { TabExhibits } from "../../lib/game-settings/settings-arrange"
import { exhibitSummary } from "../../lib/game-settings/settings-share"
import type { Setting } from "../../lib/game-settings/settings-types"
import { ExhibitActions } from "./exhibit-actions"
import { NeedTag } from "./need-tag"
import { OptionChips } from "./setting-glance"
import "./setting-index.css"

function IndexLine({
  setting,
  address,
  target,
  under = false,
}: {
  setting: Setting
  address: string
  target: string | undefined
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
 * The settings with nothing to show but their name and options, in the game's order under its headings: a line each,
 * the options under the name, the settings inside one indented under it with the game's diamond. On wide screens the
 * lines stand in two columns.
 */
export function SettingIndex({
  groups,
  inside,
  addressOf,
  target,
  titled,
}: {
  groups: TabExhibits["index"]
  inside: TabExhibits["inside"]
  addressOf: (key: string) => string
  target: string | undefined
  /** Gives the list a heading, when larger pieces come before it. */
  titled: boolean
}) {
  const text = useWikiText()
  if (!groups.length) return null
  return (
    <section className="wiki-setting-index" aria-labelledby={titled ? "wiki-setting-index-title" : undefined}>
      {titled && <h3 id="wiki-setting-index-title">{text("Các mục khác", "More settings")}</h3>}
      {groups.map((group, index) => (
        <div className="wiki-setting-index-group" key={index}>
          {group.heading && <h4>{text(...group.heading)}</h4>}
          <ul className="wiki-setting-index-list">
            {group.settings.map((setting) => (
              <li key={setting.key} className="wiki-setting-index-item">
                <IndexLine setting={setting} address={addressOf(setting.key)} target={target} />
                {(inside.get(setting.key) ?? []).map((child) => (
                  <IndexLine key={child.key} setting={child} address={addressOf(child.key)} target={target} under />
                ))}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
