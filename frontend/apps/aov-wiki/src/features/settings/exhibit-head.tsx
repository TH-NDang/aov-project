import { isEnglishLocale } from "@aov/ui/lib/locale-text"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { exhibitText } from "../../lib/game-settings/settings-share"
import type { Setting, SettingsPanel, SettingsTab, Words } from "../../lib/game-settings/settings-types"
import { ExhibitActions } from "./exhibit-actions"
import "./exhibit-head.css"

/** What kind of control a setting is in the game, in two or three words. */
function kindWords(setting: Setting): Words {
  if (setting.kind === "toggle") return ["Bật/Tắt", "On/Off"]
  if (setting.kind === "level") return ["Thanh kéo", "Slider"]
  const count = setting.options.length
  return setting.kind === "scale" ? [`${count} mức`, `${count} steps`] : [`${count} lựa chọn`, `${count} options`]
}

/**
 * The head of a piece of the settings page: its name, large on a stage piece, what kind of control it is, and the
 * buttons that copy its link or share it. While developing, a setting whose "?" card is still to be read says so.
 */
export function ExhibitHead({
  entry,
  tab,
  address,
  size = "card",
}: {
  entry: Setting | SettingsPanel
  tab: SettingsTab
  address: string
  size?: "stage" | "card"
}) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const name = text(...entry.name)
  return (
    <header className="wiki-exhibit-head" data-size={size}>
      <h3 id={`${entry.key}-name`}>{name}</h3>
      {entry.kind !== "panel" && <span className="wiki-exhibit-kind">{text(...kindWords(entry))}</span>}
      {import.meta.env.DEV && entry.kind !== "panel" && entry.hintUnread && (
        <span className="wiki-exhibit-unread">{text("? chưa chép", "? not copied")}</span>
      )}
      <ExhibitActions
        name={name}
        address={address}
        words={(url) => exhibitText(entry, tab, isEnglishLocale(locale), url)}
      />
    </header>
  )
}
