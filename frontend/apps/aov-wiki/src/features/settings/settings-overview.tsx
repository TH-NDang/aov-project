import { Link } from "react-router"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { ALL_SETTINGS, SETTINGS_TABS, settingsPath, tabOfSetting } from "../../lib/game-settings/settings-catalog"
import { SETTING_NEEDS, type SettingNeed } from "../../lib/game-settings/settings-needs"
import { isSetting } from "../../lib/game-settings/settings-types"
import { ChapterMark } from "./chapter-mark"
import { SettingAdviceCard } from "./setting-advice"
import { SettingTaste } from "./setting-taste"
import "./settings-overview.css"

/** The settings of a need, each with its line, in the need's order. */
const entriesOf = (need: SettingNeed) =>
  need.advice.flatMap((advice) => {
    const setting = ALL_SETTINGS.find((each) => each.key === advice.setting)
    return setting ? [{ advice, setting }] : []
  })

function NeedSection({ need, target }: { need: SettingNeed; target: string | undefined }) {
  const text = useWikiText()
  const entries = entriesOf(need)
  return (
    <section className="wiki-settings-need" id={need.key} aria-labelledby={`${need.key}-title`}>
      <header className="wiki-settings-need-head">
        <h2 id={`${need.key}-title`}>
          {text(...need.name)}
          <small>{entries.length}</small>
        </h2>
        <p>{text(...need.lead)}</p>
      </header>
      {need.key === "taste" ? (
        <SettingTaste entries={entries} target={target} />
      ) : (
        <ul className="wiki-settings-need-cards">
          {entries.map(({ advice, setting }) => (
            <li key={setting.key}>
              <SettingAdviceCard advice={advice} setting={setting} tab={tabOfSetting(setting)} target={target} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/**
 * The settings page without a tab: the settings sorted by what the reader needs (what almost everyone should set,
 * what pays off with some heroes, what depends on the phone, what is down to habit), then every tab of the game's
 * menu, for the rest in the game's order.
 */
export function SettingsOverview({ target }: { target: string | undefined }) {
  const text = useWikiText()
  const { href } = useWikiContext()
  return (
    <>
      {SETTING_NEEDS.map((need) => (
        <NeedSection key={need.key} need={need} target={target} />
      ))}

      <section className="wiki-settings-need" id="menu" aria-labelledby="menu-title">
        <header className="wiki-settings-need-head">
          <h2 id="menu-title">{text("Theo menu game", "By the game's menu")}</h2>
          <p>{text("Mọi mục, đúng thứ tự trong game.", "Every setting, in the game's order.")}</p>
        </header>
        <ol className="wiki-settings-chapters">
          {SETTINGS_TABS.map((tab) => {
            const count = tab.entries.filter(isSetting).length
            return (
              <li key={tab.key}>
                <Link className="wiki-settings-chapter" to={href(settingsPath(tab.key))}>
                  <span className="wiki-frame-socket" aria-hidden="true">
                    <ChapterMark tab={tab.key} className="wiki-settings-chapter-mark" />
                  </span>
                  <span className="wiki-settings-chapter-words">
                    <strong>{text(...tab.name)}</strong>
                    <small>{text(...tab.blurb)}</small>
                  </span>
                  {count > 0 && <span className="wiki-settings-chapter-count">{count}</span>}
                </Link>
              </li>
            )
          })}
        </ol>
      </section>
    </>
  )
}
