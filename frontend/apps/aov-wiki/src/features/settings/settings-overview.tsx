import { Link } from "react-router"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { ALL_SETTINGS, GAME_MENU } from "../../lib/game-settings/settings-catalog"
import { SETTING_NEEDS, type SettingNeed } from "../../lib/game-settings/settings-needs"
import { isTopicEntry, settingAddress } from "../../lib/game-settings/settings-topics"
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
              <SettingAdviceCard advice={advice} setting={setting} target={target} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/**
 * The settings page without a topic: the settings sorted by what the reader needs (what almost everyone should set,
 * what pays off with some heroes, what depends on the phone, what is down to habit), then each setting on the page by
 * the tab of the game's menu that keeps it, for a reader who knows where it is in the game; each name leads to its
 * topic.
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
          <h2 id="menu-title">{text("Tìm theo menu game", "Find by the game's menu")}</h2>
          <p>
            {text(
              "Các mục trên trang, theo tab và thứ tự trong game.",
              "The settings on this page, by the game's tabs and order.",
            )}
          </p>
        </header>
        <div className="wiki-settings-menu">
          {GAME_MENU.map((tab) => (
            <section key={tab.key} className="wiki-settings-menu-tab" aria-labelledby={`menu-${tab.key}`}>
              <h3 id={`menu-${tab.key}`}>{text(...tab.name)}</h3>
              <ul>
                {tab.entries
                  .filter((entry) => isTopicEntry(entry.key))
                  .map((entry) => (
                    <li key={entry.key}>
                      <Link to={href(settingAddress(entry.key))}>{text(...entry.name)}</Link>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
    </>
  )
}
