import { isEnglishLocale } from "@aov/ui/lib/locale-text"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { picturesOf } from "../../lib/game-settings/settings-arrange"
import { settingArt } from "../../lib/game-settings/settings-art"
import { exhibitSummary } from "../../lib/game-settings/settings-share"
import { menuTabOf } from "../../lib/game-settings/settings-topics"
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

/** Where the game's menu keeps a setting or panel: Settings, then the tab. */
export function MenuPlace({ entryKey }: { entryKey: string }) {
  const text = useWikiText()
  return (
    <span className="wiki-exhibit-place">
      {text("Cài đặt", "Settings")}
      <WikiIcon name="chevronRight" size={12} />
      {text(...menuTabOf(entryKey).name)}
    </span>
  )
}

/**
 * The head of a setting or panel in its topic: its name, what kind of control it is, the tag that leads to it among
 * the settings sorted by need and its share button, then where the game's menu keeps it, unless its section already
 * says so. While developing, a setting whose "?" card is still to be read says so.
 */
export function ExhibitHead({
  entry,
  address,
  level,
  place,
}: {
  entry: Setting | SettingsPanel
  address: string
  /** The heading level of the name: 4 under a section's heading, else 3. */
  level: 3 | 4
  /** Whether to say where the game's menu keeps it. */
  place: boolean
}) {
  const text = useWikiText()
  const { locale } = useWikiContext()
  const name = text(...entry.name)
  const Name = level === 4 ? "h4" : "h3"
  return (
    <header className="wiki-exhibit-head">
      <Name id={`${entry.key}-name`} className="wiki-exhibit-name">
        {name}
      </Name>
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
      {place && <MenuPlace entryKey={entry.key} />}
    </header>
  )
}
