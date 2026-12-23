import type { ReactNode } from "react"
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

const MARKS: Record<string, ReactNode> = {
  wifi: <path d="M3 9.5a13 13 0 0 1 18 0M6 13a8.5 8.5 0 0 1 12 0M9 16.5a4 4 0 0 1 6 0M12 20h.01" />,
  dish: <path d="M5 5a10 10 0 0 0 14 14L5 5Zm7 7 5-5m0 0h.01M9 20h6" />,
  phone: <path d="M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm3 15h2" />,
  router: (
    <path d="M4 14h16v5H4zM8 14l-1-6m10 6 1-6M8 16.5h.01M12 16.5h.01M9.5 6.5a4 4 0 0 1 5 0M7.5 4.5a7 7 0 0 1 9 0" />
  ),
}

const MEASURES: readonly { mark: keyof typeof MARKS; value: string; label: Words }[] = [
  { mark: "wifi", value: "ms", label: ["Đang chờ mạng", "Network latency"] },
  { mark: "dish", value: "ms", label: ["Đang chờ băng thông", "Bandwidth latency"] },
  { mark: "phone", value: "#", label: ["Số lượng thiết bị chia sẻ Wi-Fi", "Devices sharing the Wi-Fi"] },
  { mark: "router", value: "ms", label: ["Đang chờ router", "Router latency"] },
]

function NetworkCheck() {
  const text = useWikiText()
  return (
    <div className="wiki-network-check">
      <p className="wiki-network-check-type">
        {text("Loại internet", "Connection")} <strong>Wi-Fi / 4G</strong>
      </p>
      <ul>
        {MEASURES.map((measure) => (
          <li key={measure.mark}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {MARKS[measure.mark]}
            </svg>
            <strong>{measure.value}</strong>
            <span>{text(...measure.label)}</span>
          </li>
        ))}
      </ul>
      <p className="wiki-network-check-note">
        {text(
          "Bấm Kiểm tra mạng trong game để đo; số ms càng thấp càng tốt.",
          "Press Network check in the game to measure; the lower the ms, the better.",
        )}
      </p>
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
      {panel.view === "networkCheck" && <NetworkCheck />}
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
