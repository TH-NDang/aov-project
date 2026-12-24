import type { ReactNode } from "react"
import { useWikiText } from "../../context/wiki-context"
import { picturesOf } from "../../lib/game-settings/settings-arrange"
import type { Setting, SettingOption, SettingPicture } from "../../lib/game-settings/settings-types"
import { ExhibitHead } from "./exhibit-head"
import { canCompare, PictureCompare, type ComparePart } from "./setting-compare"
import { OptionPlates, SettingGlance } from "./setting-glance"
import { SettingInside } from "./setting-inside"
import { SettingNotes } from "./setting-notes"
import { isPictureShown, PicturePlates, SettingPictures } from "./setting-pictures"
import "./setting-row.css"

type PicturedOption = SettingOption & { picture: SettingPicture }

const isPictured = (option: SettingOption): option is PicturedOption =>
  option.picture !== undefined && isPictureShown(option.picture)

/**
 * What a row shows of its pictures, and how it is laid out: a single picture or comparison sits beside the words
 * ("spread"); option pictures, two comparisons or several pictures sit under the name ("gallery").
 */
function rowMedia(setting: Setting): { media: ReactNode; layout: "spread" | "gallery"; plates: ReactNode } {
  const options = "options" in setting ? setting.options : []
  const ownPictures = setting.pictures ?? []

  if (setting.compare) {
    const optionPair: ComparePart[] = options.flatMap((option) =>
      option.picture ? [{ picture: option.picture, label: option.label }] : [],
    )
    const ownPair: ComparePart[] = ownPictures.map((picture) => ({ picture, label: picture.caption ?? picture.alt }))
    const optionsCompared = canCompare(optionPair)
    const ownCompared = canCompare(ownPair)
    if (optionsCompared || ownCompared) {
      // A lone comparison sits beside the words like a lone picture; two of them, or one and other pictures, go under.
      const shownCount = (optionsCompared ? 1 : 0) + (ownCompared || ownPictures.some(isPictureShown) ? 1 : 0)
      return {
        layout: shownCount > 1 ? "gallery" : "spread",
        media: (
          <div className="wiki-setting-row-compares">
            {optionsCompared && <PictureCompare pair={optionPair as [ComparePart, ComparePart]} />}
            {ownCompared ? (
              <PictureCompare pair={ownPair as [ComparePart, ComparePart]} />
            ) : (
              <SettingPictures pictures={ownPictures} />
            )}
          </div>
        ),
        plates: optionsCompared ? <OptionPlates options={options} /> : <SettingGlance setting={setting} />,
      }
    }
  }

  const pictured = options.filter(isPictured)
  const rest = options.filter((option) => !isPictured(option))
  if (pictured.length) {
    return {
      layout: "gallery",
      media: (
        <>
          <PicturePlates options={pictured} />
          <SettingPictures pictures={ownPictures} />
        </>
      ),
      plates: rest.length > 0 && <OptionPlates options={rest} />,
    }
  }
  const shownOwn = ownPictures.filter(isPictureShown)
  return {
    layout: shownOwn.length === 1 ? "spread" : "gallery",
    media: <SettingPictures pictures={ownPictures} />,
    plates: <SettingGlance setting={setting} />,
  }
}

/**
 * One setting as a row of its topic, with no frame of its own: its name, where the game keeps it and what it does,
 * then its pictures (each option's over its name, or two pictures of one scene to compare with a dragged line), its
 * options, the game's own words, a tip and the settings inside it. A single picture or comparison stands beside the
 * words on wide screens; a setting without pictures is words only.
 */
export function SettingRow({
  setting,
  inside,
  address,
  target,
  level,
  place,
}: {
  setting: Setting
  inside: readonly Setting[]
  address: string
  target: string | undefined
  level: 3 | 4
  place: boolean
}) {
  const text = useWikiText()
  const pictured = picturesOf(setting).some(isPictureShown)
  const { media, layout, plates } = pictured
    ? rowMedia(setting)
    : { media: null, layout: "words" as const, plates: <SettingGlance setting={setting} /> }
  return (
    <article
      id={setting.key}
      className="wiki-setting-row"
      data-layout={layout}
      data-current={target === setting.key || undefined}
      aria-labelledby={`${setting.key}-name`}
    >
      <div className="wiki-setting-row-head">
        <ExhibitHead entry={setting} address={address} level={level} place={place} />
        {setting.explain && <p>{text(...setting.explain)}</p>}
      </div>
      {media && <div className="wiki-setting-row-media">{media}</div>}
      <div className="wiki-setting-row-words">
        {plates}
        <SettingNotes hint={setting.hint} tip={setting.tip} />
        <SettingInside settings={inside} target={target} />
      </div>
    </article>
  )
}
