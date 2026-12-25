import type { ReactNode } from "react"
import { Link } from "react-router"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import type { SetSection } from "../../lib/game-settings/settings-set"
import { isTopicEntry, settingAddress } from "../../lib/game-settings/settings-topics"
import type { Setting } from "../../lib/game-settings/settings-types"
import "./set-section-list.css"

/**
 * The settings of a set, section by section, each a small heading over one flat sheet whose rows part with thin lines,
 * as on the topics. A row names its setting, linked to where the page explains it, and ends with what `end` draws:
 * the value picked, or the choices to pick from. With `topics`, a topic's name stands over its first section.
 */
export function SetSectionList({
  sections,
  end,
  topics = false,
}: {
  sections: readonly SetSection[]
  end: (setting: Setting) => ReactNode
  topics?: boolean
}) {
  const text = useWikiText()
  const { href } = useWikiContext()
  return (
    <div className="wiki-set-sections">
      {sections.map((section, index) => {
        const opensTopic = topics && sections[index - 1]?.topic !== section.topic
        return (
          <section key={`${section.topic.key}-${index}`} className="wiki-set-section">
            {opensTopic && <h3 className="wiki-set-topic">{text(...section.topic.name)}</h3>}
            {section.name && <h4>{text(...section.name)}</h4>}
            <div className="wiki-set-rows">
              {section.settings.map((setting) => (
                <div
                  key={setting.key}
                  className="wiki-set-row"
                  data-inside={(setting.under && !isTopicEntry(setting.key)) || undefined}
                >
                  <Link className="wiki-set-name" to={href(settingAddress(setting.key))}>
                    {text(...setting.name)}
                  </Link>
                  {end(setting)}
                </div>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
