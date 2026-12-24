import { useState } from "react"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiText } from "../../context/wiki-context"
import { setSections, withPick, type SettingsSet } from "../../lib/game-settings/settings-set"
import { SETTINGS_TOPICS, type SettingsTopicKey } from "../../lib/game-settings/settings-topics"
import { SetPicker } from "./set-picker"
import { SetSectionList } from "./set-section-list"
import "./set-editor.css"

const ALL_SECTIONS = setSections()

/**
 * The reader's own set being picked: one topic at a time, each setting with its choices, then a bar that stays at
 * the bottom of the screen with how many are picked and the way to see and send the set.
 */
export function SetEditor({
  set,
  onChange,
  onSend,
}: {
  set: SettingsSet
  onChange: (set: SettingsSet) => void
  /** Opens the set as whoever receives it will see it, with the ways to send it. */
  onSend: () => void
}) {
  const text = useWikiText()
  const [topic, setTopic] = useState<SettingsTopicKey>(SETTINGS_TOPICS[0]!.key)
  const count = set.picks.size
  const pickedIn = (key: SettingsTopicKey) =>
    ALL_SECTIONS.filter((section) => section.topic.key === key)
      .flatMap((section) => section.settings)
      .filter((setting) => set.picks.has(setting.key)).length
  return (
    <section className="wiki-set-editor" aria-labelledby="wiki-set-editor-title">
      <header className="wiki-set-editor-head">
        <h2 id="wiki-set-editor-title">{text("Bộ của bạn", "Your setup")}</h2>
        <p>{text("Chọn những mục muốn gửi. Bấm lại để bỏ.", "Pick what you want to send. Tap again to let go.")}</p>
      </header>
      <div className="wiki-set-topics" role="group" aria-label={text("Chủ đề", "Topic")}>
        {SETTINGS_TOPICS.map((each) => {
          const picked = pickedIn(each.key)
          return (
            <button key={each.key} type="button" aria-pressed={each.key === topic} onClick={() => setTopic(each.key)}>
              {text(...each.name)}
              {picked > 0 && <small>{picked}</small>}
            </button>
          )
        })}
      </div>
      <SetSectionList
        sections={ALL_SECTIONS.filter((section) => section.topic.key === topic)}
        end={(setting) => (
          <SetPicker
            setting={setting}
            value={set.picks.get(setting.key)}
            onPick={(value) => onChange(withPick(set, setting.key, value))}
          />
        )}
      />
      {count > 0 && (
        <div className="wiki-set-bar">
          <span>{text(`Đã chọn ${count} mục`, count === 1 ? "1 setting picked" : `${count} settings picked`)}</span>
          <button
            type="button"
            className="wiki-set-clear"
            aria-label={text("Bỏ hết", "Let all go")}
            onClick={() => onChange({ ...set, picks: new Map() })}
          >
            <WikiIcon name="broom" size={18} />
          </button>
          <button type="button" className="wiki-set-send" onClick={onSend}>
            {text("Xem và gửi", "See and send")}
            <WikiIcon name="chevronRight" size={16} />
          </button>
        </div>
      )}
    </section>
  )
}
