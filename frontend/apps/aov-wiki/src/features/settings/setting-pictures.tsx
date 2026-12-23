import { useWikiText } from "../../context/wiki-context"
import { settingArt } from "../../lib/game-settings/settings-art"
import type { SettingOption, SettingPicture } from "../../lib/game-settings/settings-types"
import { OptionMarks } from "./setting-glance"
import "./setting-pictures.css"

/**
 * Whether the page shows a picture: once it is in Media, and while developing also before, as a marked empty place so
 * the pictures still to take are easy to find.
 */
export const isPictureShown = (picture: SettingPicture) => settingArt(picture.art) !== undefined || import.meta.env.DEV

/** One picture of a setting, from Media, or its marked empty place while developing. */
export function SettingArt({ picture }: { picture: SettingPicture }) {
  const text = useWikiText()
  const src = settingArt(picture.art)
  if (!src && !import.meta.env.DEV) return null
  return (
    <span className="wiki-setting-art" data-shape={picture.shape ?? "wide"}>
      {src ? (
        <img src={src} alt={text(...picture.alt)} loading="lazy" decoding="async" />
      ) : (
        <span className="wiki-setting-art-missing">
          {text("Ảnh chờ chụp", "Picture to take")}: {picture.art}
        </span>
      )}
    </span>
  )
}

/** The pictures of a setting itself, with the game's words under each where it has some. */
export function SettingPictures({ pictures }: { pictures: readonly SettingPicture[] }) {
  const text = useWikiText()
  const shown = pictures.filter(isPictureShown)
  if (!shown.length) return null
  return (
    <div className="wiki-setting-pictures" data-count={shown.length}>
      {shown.map((picture) => (
        <figure key={picture.art}>
          <SettingArt picture={picture} />
          {picture.caption && <figcaption>{text(...picture.caption)}</figcaption>}
        </figure>
      ))}
    </div>
  )
}

/**
 * Options that have a picture, each as the picture with a label plate under it (the option's name, the game's small
 * line and marks), then what the game says of it.
 */
export function PicturePlates({ options }: { options: readonly (SettingOption & { picture: SettingPicture })[] }) {
  const text = useWikiText()
  return (
    <ul className="wiki-picture-plates" data-shape={options[0]?.picture.shape ?? "wide"}>
      {options.map((option) => (
        <li key={option.label[1]} data-default={option.isDefault || undefined}>
          <SettingArt picture={option.picture} />
          <div className="wiki-picture-plate">
            <strong>{text(...option.label)}</strong>
            {option.note && <span className="wiki-picture-plate-note">{text(...option.note)}</span>}
            <OptionMarks option={option} />
          </div>
          {option.hint && <p>{text(...option.hint)}</p>}
        </li>
      ))}
    </ul>
  )
}
