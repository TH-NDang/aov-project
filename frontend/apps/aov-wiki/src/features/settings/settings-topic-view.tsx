import type { MouseEvent } from "react"
import { Link } from "react-router"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { arrangeSection } from "../../lib/game-settings/settings-arrange"
import {
  SETTINGS_TOPICS,
  menuTabOf,
  settingsInside,
  settingsPath,
  topicEntries,
  type SettingsTopic,
  type SettingsTopicSection,
} from "../../lib/game-settings/settings-topics"
import { isSetting } from "../../lib/game-settings/settings-types"
import { MenuPlace } from "./exhibit-head"
import { SettingLines } from "./setting-lines"
import { isPictureShown } from "./setting-pictures"
import { SettingRow } from "./setting-row"
import { SettingsPanelView } from "./settings-panels"
import "./settings-topic-view.css"

const sectionTitleId = (topic: SettingsTopic, index: number) => `${topic.key}-section-${index}`

/** Brings a section's title under the page's bars without changing the address, which names one setting only. */
function jumpTo(event: MouseEvent<HTMLAnchorElement>, id: string) {
  const title = document.getElementById(id)
  if (!title) return
  event.preventDefault()
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  title.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" })
}

function TopicSection({
  topic,
  section,
  index,
  target,
}: {
  topic: SettingsTopic
  section: SettingsTopicSection
  index: number
  target: string | undefined
}) {
  const text = useWikiText()
  const { link } = useWikiContext()
  const addressOf = (key: string) => link(`${settingsPath(topic.key)}#${key}`)
  const titleId = sectionTitleId(topic, index)
  const level = section.name ? 4 : 3
  // A titled section whose settings all sit on one tab of the game says so once, by its title, instead of on each.
  const tabs = new Set(section.entries.map((entry) => menuTabOf(entry.key).key))
  const placeOnce = section.name !== undefined && tabs.size === 1
  const place = !placeOnce
  return (
    <section className="wiki-settings-section" aria-labelledby={section.name ? titleId : undefined}>
      {section.name && (
        <header className="wiki-settings-section-head">
          <h3 id={titleId}>{text(...section.name)}</h3>
          {placeOnce && <MenuPlace entryKey={section.entries[0].key} />}
        </header>
      )}
      <div className="wiki-settings-sheet">
        {arrangeSection(section.entries, isPictureShown, settingsInside).map((part) => {
          if (part.kind === "panel")
            return (
              <SettingsPanelView
                key={part.panel.key}
                panel={part.panel}
                address={addressOf(part.panel.key)}
                current={target === part.panel.key}
                level={level}
                place={place}
              />
            )
          if (part.kind === "row")
            return (
              <SettingRow
                key={part.setting.key}
                setting={part.setting}
                inside={settingsInside(part.setting.key)}
                address={addressOf(part.setting.key)}
                target={target}
                level={level}
                place={place}
              />
            )
          return (
            <SettingLines
              key={part.settings[0].key}
              settings={part.settings}
              insideOf={settingsInside}
              addressOf={addressOf}
              target={target}
              place={place}
            />
          )
        })}
      </div>
    </section>
  )
}

/**
 * One topic of the settings page: its name and line, a row of links to its sections when it has several, then its
 * sections, each one sheet whose rows are the settings that go together, wherever the game's menu keeps them; then the
 * ways to the topics beside it.
 */
export function SettingsTopicView({ topic, target }: { topic: SettingsTopic; target: string | undefined }) {
  const text = useWikiText()
  const { href } = useWikiContext()
  const count = topicEntries(topic).filter(isSetting).length
  const place = SETTINGS_TOPICS.indexOf(topic)
  const before = SETTINGS_TOPICS[place - 1]
  const after = SETTINGS_TOPICS[place + 1]

  return (
    <section className="wiki-settings-topic" aria-labelledby="wiki-settings-topic-title">
      <header className="wiki-settings-topic-head">
        <div className="wiki-settings-topic-title">
          <h2 id="wiki-settings-topic-title">{text(...topic.name)}</h2>
          <p>{text(...topic.blurb)}</p>
        </div>
        {count > 0 && (
          <MetaFacts
            look="chips"
            facts={[{ key: "count", value: text(`${count} mục`, count === 1 ? "1 setting" : `${count} settings`) }]}
          />
        )}
      </header>

      {topic.sections.filter((section) => section.name).length > 1 && (
        <nav className="wiki-settings-jumps" aria-label={text("Trong chủ đề này", "In this topic")}>
          {topic.sections.map((section, index) => {
            if (!section.name) return null
            const id = sectionTitleId(topic, index)
            const settings = section.entries.filter(isSetting).length
            return (
              <a key={id} href={`#${id}`} onClick={(event) => jumpTo(event, id)}>
                {text(...section.name)}
                {settings > 0 && <span>{settings}</span>}
              </a>
            )
          })}
        </nav>
      )}

      {topic.sections.map((section, index) => (
        <TopicSection key={index} topic={topic} section={section} index={index} target={target} />
      ))}

      <nav className="wiki-settings-steps" aria-label={text("Chủ đề bên cạnh", "Next to this topic")}>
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
