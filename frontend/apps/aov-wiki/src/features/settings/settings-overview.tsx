import { Link } from "react-router"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { picturesOf } from "../../lib/game-settings/settings-arrange"
import { settingArt } from "../../lib/game-settings/settings-art"
import { SETTINGS_TABS, settingsPath } from "../../lib/game-settings/settings-catalog"
import { isSetting, type SettingPicture, type SettingsTab } from "../../lib/game-settings/settings-types"
import { ChapterMark } from "./chapter-mark"
import "./settings-overview.css"

/** The first picture of a tab that is in Media, for its cover. */
function coverOf(tab: SettingsTab): SettingPicture | undefined {
  const pictures = tab.entries.flatMap((entry) => (isSetting(entry) ? picturesOf(entry) : (entry.pictures ?? [])))
  return pictures.find((picture) => settingArt(picture.art))
}

/** The settings with a picture in Media, each with the first such picture, in the game's order. */
const pictured = () =>
  SETTINGS_TABS.flatMap((tab) =>
    tab.entries.filter(isSetting).flatMap((setting) => {
      const picture = picturesOf(setting).find((each) => settingArt(each.art))
      return picture ? [{ tab, setting, picture }] : []
    }),
  )

/**
 * The settings page without a tab: a card for each tab of the game's menu, its cover the tab's first picture (or its
 * drawing while it has none) under a plate with its name and line; then the settings that have pictures, to jump
 * straight to.
 */
export function SettingsOverview() {
  const text = useWikiText()
  const { href } = useWikiContext()
  const worth = pictured()
  return (
    <>
      <ol className="wiki-settings-chapters">
        {SETTINGS_TABS.map((tab, index) => {
          const cover = coverOf(tab)
          return (
            <li key={tab.key}>
              <Link className="wiki-settings-chapter" to={href(settingsPath(tab.key))}>
                {cover ? (
                  <img className="wiki-settings-chapter-art" src={settingArt(cover.art)} alt="" loading="lazy" />
                ) : (
                  <ChapterMark tab={tab.key} className="wiki-settings-chapter-glyph" />
                )}
                <span className="wiki-settings-chapter-number" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="wiki-settings-chapter-plate">
                  <span className="wiki-frame-socket" aria-hidden="true">
                    <ChapterMark tab={tab.key} className="wiki-settings-chapter-mark" />
                  </span>
                  <span className="wiki-settings-chapter-words">
                    <strong>{text(...tab.name)}</strong>
                    <small>{text(...tab.blurb)}</small>
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ol>

      {worth.length > 0 && (
        <section className="wiki-settings-worth" aria-labelledby="wiki-settings-worth-title">
          <h2 id="wiki-settings-worth-title">{text("Xem bằng ảnh", "In pictures")}</h2>
          <ul>
            {worth.map(({ tab, setting, picture }) => (
              <li key={setting.key}>
                <Link to={href(`${settingsPath(tab.key)}#${setting.key}`)}>
                  <img src={settingArt(picture.art)} alt="" loading="lazy" data-shape={picture.shape ?? "wide"} />
                  <strong>{text(...setting.name)}</strong>
                  <small>{text(...tab.name)}</small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
