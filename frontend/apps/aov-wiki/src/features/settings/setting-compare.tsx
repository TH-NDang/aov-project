import { useState, type CSSProperties } from "react"
import { useWikiText } from "../../context/wiki-context"
import { settingArt } from "../../lib/game-settings/settings-art"
import type { SettingPicture, Words } from "../../lib/game-settings/settings-types"
import "./setting-compare.css"

export interface ComparePart {
  picture: SettingPicture
  label: Words
}

/** Whether both pictures of a pair are in Media, so they can be laid one over the other. */
export const canCompare = (pair: readonly ComparePart[]) =>
  pair.length === 2 && pair.every((part) => settingArt(part.picture.art) !== undefined)

/**
 * Two pictures of the same scene, one over the other, with a line between them: the first shows left of the line,
 * the second right of it. Dragging anywhere on the pictures, or the arrow keys, moves the line; each side keeps its
 * name in a corner.
 */
export function PictureCompare({ pair, caption }: { pair: readonly [ComparePart, ComparePart]; caption?: Words }) {
  const text = useWikiText()
  const [cut, setCut] = useState(50)
  const [first, second] = pair
  const firstName = text(...first.label)
  const secondName = text(...second.label)
  return (
    <figure className="wiki-picture-compare" style={{ "--cut": `${cut}%` } as CSSProperties}>
      <div className="wiki-picture-compare-stage">
        <img src={settingArt(second.picture.art)} alt={text(...second.picture.alt)} decoding="async" />
        <img
          className="wiki-picture-compare-top"
          src={settingArt(first.picture.art)}
          alt={text(...first.picture.alt)}
          decoding="async"
        />
        <span className="wiki-picture-compare-line" aria-hidden="true">
          <i />
        </span>
        <span className="wiki-picture-compare-name" data-at="start" aria-hidden="true">
          {firstName}
        </span>
        <span className="wiki-picture-compare-name" data-at="end" aria-hidden="true">
          {secondName}
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={cut}
          onChange={(event) => setCut(Number(event.target.value))}
          aria-label={text(`So sánh ${firstName} với ${secondName}`, `Compare ${firstName} with ${secondName}`)}
          aria-valuetext={`${cut}% ${firstName}`}
        />
      </div>
      {caption && <figcaption>{text(...caption)}</figcaption>}
    </figure>
  )
}
