import { Link } from "react-router"
import { GameFrame } from "../../components/game-frame"
import { WikiIcon, type WikiIconName } from "../../components/wiki-icon"
import { useWikiText } from "../../context/wiki-context"
import { SETTINGS_TABS, settingsPath } from "../../lib/game-settings/settings-catalog"
import type { Setup } from "../../lib/game-settings/settings-setup"
import { isSetting, type Words } from "../../lib/game-settings/settings-types"
import { SetupSummary } from "./setup-summary"
import "./settings-overview.css"

const STEPS: readonly { icon: WikiIconName; title: Words; line: Words }[] = [
  {
    icon: "check",
    title: ["Chọn như trong game", "Pick as in the game"],
    line: ["Lựa chọn được lưu trên trình duyệt này.", "Your picks stay in this browser."],
  },
  {
    icon: "share",
    title: ["Chia sẻ hoặc chép chữ", "Share or copy as text"],
    line: ["Gửi link cho bạn bè, dán vào nhóm chat.", "Send the link to friends or paste it in a chat."],
  },
  {
    icon: "paste",
    title: ["Dán bộ của người khác", "Paste someone's setup"],
    line: ["Xem trước, rồi bấm Dùng bộ này.", "Look it over, then press Use this setup."],
  },
]

/**
 * The settings page without a tab: a tile for each tab of the game's menu, with a mark for each of its settings that
 * lights once picked, then the setup on the page, or how to keep and share one while it is empty.
 */
export function SettingsOverview({
  setup,
  shared,
  to,
}: {
  setup: Setup
  shared: boolean
  to: (path: string) => string
}) {
  const text = useWikiText()
  return (
    <>
      <ol className="wiki-settings-tiles">
        {SETTINGS_TABS.map((tab, index) => {
          const settings = tab.entries.filter(isSetting)
          const picked = settings.filter((setting) => setup.has(setting.n)).length
          return (
            <GameFrame
              as="li"
              key={tab.key}
              hover
              plain
              className="wiki-settings-tile"
              data-picked={picked > 0 || undefined}
            >
              <Link to={to(settingsPath(tab.key))}>
                <span className="wiki-settings-tile-number" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <strong>{text(...tab.name)}</strong>
                <span className="wiki-settings-tile-blurb">{text(...tab.blurb)}</span>
                {settings.length > 0 ? (
                  <span className="wiki-settings-tile-marks">
                    <span aria-hidden="true">
                      {settings.map((setting) => (
                        <i key={setting.n} data-on={setup.has(setting.n) || undefined} />
                      ))}
                    </span>
                    <small>
                      {picked > 0
                        ? text(`${picked}/${settings.length} đã chọn`, `${picked}/${settings.length} picked`)
                        : text(`${settings.length} thiết lập`, `${settings.length} settings`)}
                    </small>
                  </span>
                ) : (
                  <span className="wiki-settings-tile-marks">
                    <small>{text("Xem cách dùng", "How it works")}</small>
                  </span>
                )}
              </Link>
            </GameFrame>
          )
        })}
      </ol>

      {setup.size > 0 ? (
        <section className="wiki-settings-setup" aria-labelledby="wiki-settings-setup-title">
          <h2 id="wiki-settings-setup-title">
            {shared ? text("Bộ được chia sẻ", "Shared setup") : text("Bộ của bạn", "Your setup")}
          </h2>
          <SetupSummary setup={setup} to={to} />
        </section>
      ) : (
        <section className="wiki-settings-how" aria-labelledby="wiki-settings-how-title">
          <h2 id="wiki-settings-how-title">{text("Lưu và chia sẻ bộ cài đặt", "Keep and share a setup")}</h2>
          <ol>
            {STEPS.map((step) => (
              <li key={step.icon}>
                <span className="wiki-frame-socket" aria-hidden="true">
                  <WikiIcon name={step.icon} size={18} />
                </span>
                <strong>{text(...step.title)}</strong>
                <span>{text(...step.line)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  )
}
