import { useWikiText } from "../../context/wiki-context"
import type { SettingsPanel, Words } from "../../lib/game-settings/settings-types"
import { ExhibitHead } from "./exhibit-head"
import { SettingNotes } from "./setting-notes"
import { SettingPictures } from "./setting-pictures"
import "./settings-panels.css"

/** The quick chat groups of the default pings, and the lines of the first one as the game lists them. */
const QUICK_CHAT_GROUPS: readonly Words[] = [
  ["Cố thủ", "Defend"],
  ["Tiến công", "Attack"],
  ["Trao đổi", "Talk"],
]
const DEFEND_LINES: readonly Words[] = [
  ["Coi chừng bụi cỏ!", "Watch the bushes!"],
  ["Kẻ địch biến mất!", "Enemy missing!"],
  ["Thủ cao lên!", "Defend up high!"],
  ["Cần hỗ trợ!", "Need help!"],
  ["Tập trung mục tiêu nào", "Focus the target"],
]
/** Six lines as one player picked them, to show what the "Picked" column holds. */
const PICKED_LINES: readonly Words[] = [
  ["Để mình ăn bùa cho", "Let me take the buff"],
  ["Tập trung mục tiêu nào", "Focus the target"],
  ["Cần hỗ trợ!", "Need help!"],
  ["Thủ cao lên!", "Defend up high!"],
  ["Tập trung sắp giao tranh", "Group up, fight soon"],
  ["Dọn sạch đường nào", "Clear the lane"],
]

function QuickChat() {
  const text = useWikiText()
  return (
    <div className="wiki-quick-chat">
      <div className="wiki-quick-chat-source">
        <p className="wiki-quick-chat-tabs">
          <span data-on="">{text("Ping mặc định", "Default pings")}</span>
          <span>{text("Ping chủ đề", "Themed pings")}</span>
        </p>
        <p className="wiki-quick-chat-groups">
          {QUICK_CHAT_GROUPS.map((group, index) => (
            <span key={index} data-on={index === 0 || undefined}>
              {text(...group)}
            </span>
          ))}
        </p>
        <ul>
          {DEFEND_LINES.map((line, index) => (
            <li key={index}>{text(...line)}</li>
          ))}
        </ul>
      </div>
      <div className="wiki-quick-chat-picked">
        <p className="wiki-quick-chat-head">{text("Đã chọn", "Picked")}</p>
        <ol>
          {PICKED_LINES.map((line, index) => (
            <li key={index}>{text(...line)}</li>
          ))}
        </ol>
        <p className="wiki-quick-chat-note">
          {text("Ví dụ sáu câu một người chơi chọn", "Six lines one player picked")}
        </p>
      </div>
    </div>
  )
}

/**
 * A part of the game's menu that is not a setting, as a row of its topic: what it holds, drawn like the game where
 * the page knows how.
 */
export function SettingsPanelView({
  panel,
  address,
  current,
  level,
  place,
}: {
  panel: SettingsPanel
  address: string
  current: boolean
  level: 3 | 4
  place: boolean
}) {
  const text = useWikiText()
  return (
    <section
      className="wiki-settings-panel"
      id={panel.key}
      data-current={current || undefined}
      aria-labelledby={`${panel.key}-name`}
    >
      <ExhibitHead entry={panel} address={address} level={level} place={place} />
      {panel.view === "quickChat" && <QuickChat />}
      {panel.lines.map((line, index) => (
        <p key={index} className="wiki-settings-panel-line">
          {text(...line)}
        </p>
      ))}
      <SettingNotes hint={panel.hint} />
      {panel.pictures && <SettingPictures pictures={panel.pictures} />}
    </section>
  )
}
