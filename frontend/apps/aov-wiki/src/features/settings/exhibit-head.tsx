import { isEnglishLocale } from "@aov/ui/lib/locale-text"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { picturesOf } from "../../lib/game-settings/settings-arrange"
import { settingArt } from "../../lib/game-settings/settings-art"
import { exhibitSummary } from "../../lib/game-settings/settings-share"
import type { Setting, SettingsPanel, Words } from "../../lib/game-settings/settings-types"
import { ExhibitActions } from "./exhibit-actions"
import { NeedTag } from "./need-tag"
import "./exhibit-head.css"

/** What kind of control a setting is in the game, in two or three words. */
function kindWords(setting: Setting): Words {
  if (setting.kind === "toggle") return ["Bật/Tắt", "On/Off"]
  if (setting.kind === "level") return ["Thanh kéo", "Slider"]
  const count = setting.options.length
  return setting.kind === "scale" ? [`${count} mức`, `${count} steps`] : [`${count} lựa chọn`, `${count} options`]
}

/** The address of the first picture of a setting or panel that is in Media. */
export const firstArt = (entry: Setting | SettingsPanel) =>
  (entry.kind === "panel" ? (entry.pictures ?? []) : picturesOf(entry))
    .map((picture) => settingArt(picture.art))
    .find(Boolean)

/**
 * The head of a piece of the settings page: its name, large on a stage piece, what kind of control it is, the tag
 * that leads to it among the settings sorted by need, and its share button. While developing, a setting whose "?"
 * card is still to be read says so.
 */
export function ExhibitHead({
  entry,
  address,
  size = "card",
}: {
  entry: Setting | SettingsPanel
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
      {entry.kind !== "panel" && <NeedTag settingKey={entry.key} />}
      {import.meta.env.DEV && entry.kind !== "panel" && entry.hintUnread && (
        <span className="wiki-exhibit-unread">{text("? chưa chép", "? not copied")}</span>
      )}
      <ExhibitActions
        name={name}
        address={address}
        summary={exhibitSummary(entry, isEnglishLocale(locale))}
        picture={firstArt(entry)}
      />
    </header>
  )
}
