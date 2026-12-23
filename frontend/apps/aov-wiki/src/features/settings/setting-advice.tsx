import { isEnglishLocale } from "@aov/ui/lib/locale-text"
import { Link } from "react-router"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiContext, useWikiText } from "../../context/wiki-context"
import { settingsPath } from "../../lib/game-settings/settings-catalog"
import { picksOption, type SettingAdvice, type SettingPick } from "../../lib/game-settings/settings-needs"
import { exhibitSummary } from "../../lib/game-settings/settings-share"
import type { Setting, SettingPicture, SettingsTab, Words } from "../../lib/game-settings/settings-types"
import { ExhibitActions } from "./exhibit-actions"
import { firstArt } from "./exhibit-head"
import { FitHeroes } from "./fit-heroes"
import { canCompare, PictureCompare, type ComparePart } from "./setting-compare"
import { isPictureShown, SettingArt } from "./setting-pictures"
import "./setting-advice.css"

interface PickChoice {
  label: Words
  picked: boolean
}

/** Every choice of a setting, with the ones the Wiki suggests marked. */
function choicesOf(setting: Setting, pick: SettingPick): PickChoice[] {
  if ("on" in pick)
    return [
      { label: ["Bật", "On"], picked: pick.on },
      { label: ["Tắt", "Off"], picked: !pick.on },
    ]
  if (setting.kind === "level")
    return [
      { label: setting.low, picked: "end" in pick && pick.end === "low" },
      { label: setting.high, picked: "end" in pick && pick.end === "high" },
    ]
  if (setting.kind === "toggle") return []
  return setting.options.map((option, place) => ({ label: option.label, picked: picksOption(pick, place) }))
}

/**
 * A setting's choices in a row, the suggested ones lit with a tick, the others quiet; or, for one situation among
 * several, only the suggested ones.
 */
function PickRow({ setting, pick, onlyPicked = false }: { setting: Setting; pick: SettingPick; onlyPicked?: boolean }) {
  const text = useWikiText()
  const choices = choicesOf(setting, pick).filter((choice) => choice.picked || !onlyPicked)
  return (
    <ul className="wiki-setting-pick">
      {choices.map((choice) => (
        <li key={choice.label[1]} data-picked={choice.picked || undefined}>
          {choice.picked && <WikiIcon name="check" size={14} />}
          {text(...choice.label)}
          {choice.picked && <span className="sr-only">{text("(Wiki gợi ý)", "(suggested)")}</span>}
        </li>
      ))}
    </ul>
  )
}

/** The first suggested option of an advice, by its place, for its picture. */
function pickedPlace(advice: SettingAdvice) {
  const pick = advice.pick ?? advice.cases?.[0]?.pick
  return pick && "options" in pick ? pick.options[0] : undefined
}

/**
 * What a card shows of a setting's pictures: two pictures of one scene to compare (two options', else the setting's
 * own two), else the picture of the suggested option, else the setting's own last picture (the one that shows it at
 * work).
 */
function adviceMedia(setting: Setting, advice: SettingAdvice) {
  const options = "options" in setting ? setting.options : []
  if (setting.compare) {
    const pair: ComparePart[] = options.flatMap((option) =>
      option.picture ? [{ picture: option.picture, label: option.label }] : [],
    )
    if (canCompare(pair)) return { node: <PictureCompare pair={pair as [ComparePart, ComparePart]} />, shape: "wide" }
    const own: ComparePart[] = (setting.pictures ?? []).map((picture) => ({
      picture,
      label: picture.caption ?? picture.alt,
    }))
    if (canCompare(own)) return { node: <PictureCompare pair={own as [ComparePart, ComparePart]} />, shape: "wide" }
  }
  const place = pickedPlace(advice)
  const own = setting.pictures ?? []
  const candidates: (SettingPicture | undefined)[] = [
    place !== undefined ? options[place]?.picture : undefined,
    own[own.length - 1],
  ]
  const picture = candidates.find((each) => each !== undefined && isPictureShown(each))
  return picture ? { node: <SettingArt picture={picture} />, shape: picture.shape ?? "wide" } : null
}

/**
 * A setting among those sorted by need: its name and where it is in the game's menu, who it suits, what the Wiki
 * suggests (for everyone, or one choice per situation) and why, beside its picture.
 */
export function SettingAdviceCard({
  advice,
  setting,
  tab,
  target,
}: {
  advice: SettingAdvice
  setting: Setting
  tab: SettingsTab
  target: string | undefined
}) {
  const text = useWikiText()
  const { href, link, locale } = useWikiContext()
  const name = text(...setting.name)
  const why = advice.why ? text(...advice.why) : undefined
  const media = adviceMedia(setting, advice)
  const place = `${settingsPath(tab.key)}#${setting.key}`
  return (
    <article
      id={setting.key}
      className="wiki-setting-advice"
      data-current={target === setting.key || undefined}
      data-media={media?.shape}
      aria-labelledby={`${setting.key}-name`}
    >
      <div className="wiki-setting-advice-words">
        <header className="wiki-setting-advice-head">
          <h3 id={`${setting.key}-name`}>{name}</h3>
          <ExhibitActions
            name={name}
            address={link(`${settingsPath()}#${setting.key}`)}
            summary={why ?? exhibitSummary(setting, isEnglishLocale(locale))}
            picture={firstArt(setting)}
          />
        </header>
        <Link className="wiki-setting-advice-where" to={href(place)}>
          {text("Cài đặt", "Settings")}
          <WikiIcon name="chevronRight" size={12} />
          {text(...tab.name)}
        </Link>
        {advice.fit && <FitHeroes fit={advice.fit} />}
        {advice.pick && <PickRow setting={setting} pick={advice.pick} />}
        {advice.cases && (
          <dl className="wiki-setting-advice-cases">
            {advice.cases.map((each) => (
              <div key={each.when[1]}>
                <dt>{text(...each.when)}</dt>
                <dd>
                  <PickRow setting={setting} pick={each.pick} onlyPicked />
                </dd>
              </div>
            ))}
          </dl>
        )}
        {why && <p className="wiki-setting-advice-why">{why}</p>}
      </div>
      {media && <div className="wiki-setting-advice-media">{media.node}</div>}
    </article>
  )
}
