import { Link } from "react-router"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { arrangeTab } from "../../lib/game-settings/settings-arrange"
import { SETTINGS_TABS, settingsPath } from "../../lib/game-settings/settings-catalog"
import { isSetting, type SettingsTab } from "../../lib/game-settings/settings-types"
import { ChapterMark } from "./chapter-mark"
import { SettingIdea } from "./setting-idea"
import { SettingIndex } from "./setting-index"
import { isPictureShown } from "./setting-pictures"
import { SettingStage } from "./setting-stage"
import { SettingsPanelView } from "./settings-panels"
import "./settings-tab-view.css"

/**
 * One tab of the game's Settings menu as a small exhibition: its head, its panels, the settings with pictures as
 * large framed pieces, those with words as cards two to a row, the plain ones as a closing list, then the ways to the
 * tabs beside it.
 */
export function SettingsTabView({ tab, target }: { tab: SettingsTab; target: string | undefined }) {
  const text = useWikiText()
  const { href, link } = useWikiContext()
  const exhibits = arrangeTab(tab, isPictureShown)
  const addressOf = (key: string) => link(`${settingsPath(tab.key)}#${key}`)
  const count = tab.entries.filter(isSetting).length
  const place = SETTINGS_TABS.indexOf(tab)
  const before = SETTINGS_TABS[place - 1]
  const after = SETTINGS_TABS[place + 1]
  const insideOf = (key: string) => exhibits.inside.get(key) ?? []

  return (
    <section className="wiki-settings-tab" aria-labelledby="wiki-settings-tab-title">
      <header className="wiki-settings-tab-head">
        <span className="wiki-frame-socket" aria-hidden="true">
          <ChapterMark tab={tab.key} className="wiki-settings-tab-mark" />
        </span>
        <div className="wiki-settings-tab-title">
          <h2 id="wiki-settings-tab-title">{text(...tab.name)}</h2>
          <p>{text(...tab.blurb)}</p>
        </div>
        {count > 0 && (
          <div className="wiki-settings-tab-facts">
            <MetaFacts
              look="chips"
              facts={[{ key: "count", value: text(`${count} mục`, count === 1 ? "1 setting" : `${count} settings`) }]}
            />
          </div>
        )}
      </header>

      {exhibits.panels.map((panel) => (
        <SettingsPanelView
          key={panel.key}
          panel={panel}
          tab={tab}
          address={addressOf(panel.key)}
          current={target === panel.key}
        />
      ))}

      {exhibits.stages.map((setting, index) => (
        <SettingStage
          key={setting.key}
          setting={setting}
          tab={tab}
          inside={insideOf(setting.key)}
          address={addressOf(setting.key)}
          target={target}
          flip={index % 2 === 1}
        />
      ))}

      {exhibits.ideas.length > 0 && (
        <div className="wiki-settings-ideas">
          {exhibits.ideas.map((setting) => (
            <SettingIdea
              key={setting.key}
              setting={setting}
              tab={tab}
              inside={insideOf(setting.key)}
              address={addressOf(setting.key)}
              target={target}
            />
          ))}
        </div>
      )}

      <SettingIndex
        groups={exhibits.index}
        inside={exhibits.inside}
        addressOf={addressOf}
        target={target}
        titled={exhibits.stages.length + exhibits.ideas.length + exhibits.panels.length > 0}
      />

      <nav className="wiki-settings-steps" aria-label={text("Mục bên cạnh", "Next to this tab")}>
        {before ? (
          <Link to={href(settingsPath(before.key))} data-way="back">
            <WikiIcon name="chevronLeft" size={18} />
            {text(...before.name)}
          </Link>
        ) : (
          <span />
        )}
        {after && (
          <Link to={href(settingsPath(after.key))} data-way="on">
            {text(...after.name)}
            <WikiIcon name="chevronRight" size={18} />
          </Link>
        )}
      </nav>
    </section>
  )
}
