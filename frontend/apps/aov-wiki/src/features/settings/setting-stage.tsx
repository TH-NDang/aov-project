import type { ReactNode } from "react"
import { GameFrame } from "../../components/game-frame"
import { useWikiText } from "../../context/wiki-context"
import type { Setting, SettingOption, SettingPicture } from "../../lib/game-settings/settings-types"
import { ExhibitHead } from "./exhibit-head"
import { canCompare, PictureCompare, type ComparePart } from "./setting-compare"
import { OptionPlates, SettingGlance } from "./setting-glance"
import { SettingInside } from "./setting-inside"
import { SettingNotes } from "./setting-notes"
import { isPictureShown, PicturePlates, SettingPictures } from "./setting-pictures"
import "./setting-stage.css"

type PicturedOption = SettingOption & { picture: SettingPicture }

const isPictured = (option: SettingOption): option is PicturedOption =>
  option.picture !== undefined && isPictureShown(option.picture)

/**
 * What a stage piece shows of its pictures, and how it is laid out: a single picture or comparison sits beside the
 * words ("spread"); option pictures, two comparisons or several pictures sit under the name ("gallery").
 */
function stageMedia(setting: Setting): { media: ReactNode; layout: "spread" | "gallery"; plates: ReactNode } {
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
          <div className="wiki-setting-stage-compares">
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
 * A setting with pictures, as a large framed piece: its name and what it does, then its pictures (each option's over
 * a label plate, or two pictures of one scene to compare with a dragged line), the options without pictures, the
 * game's own words, a tip and the settings inside it. A piece with one picture lays it beside the words, on
 * alternating sides down the page.
 */
export function SettingStage({
  setting,
  inside,
  address,
  target,
  flip,
}: {
  setting: Setting
  inside: readonly Setting[]
  address: string
  target: string | undefined
  flip: boolean
}) {
  const text = useWikiText()
  const { media, layout, plates } = stageMedia(setting)
  return (
    <GameFrame
      as="section"
      id={setting.key}
      className="wiki-setting-stage"
      data-layout={layout}
      data-flip={(layout === "spread" && flip) || undefined}
      data-current={target === setting.key || undefined}
      aria-labelledby={`${setting.key}-name`}
    >
      <div className="wiki-setting-stage-head">
        <ExhibitHead entry={setting} address={address} size="stage" />
        {setting.explain && <p>{text(...setting.explain)}</p>}
      </div>
      <div className="wiki-setting-stage-media">{media}</div>
      <div className="wiki-setting-stage-words">
        {plates}
        <SettingNotes hint={setting.hint} tip={setting.tip} />
        <SettingInside settings={inside} target={target} />
      </div>
    </GameFrame>
  )
}
