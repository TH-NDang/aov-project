import { useWikiText } from "../../context/wiki-context"
import { settingArt } from "../../lib/game-settings/settings-art"
import type { SettingPicture } from "../../lib/game-settings/settings-types"
import "./setting-pictures.css"

/**
 * One picture of a setting, from Media. A picture still to be taken is left out, except while developing, where its
 * place is marked so the empty ones are easy to find.
 */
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
  const shown = pictures.filter((picture) => settingArt(picture.art) || import.meta.env.DEV)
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
