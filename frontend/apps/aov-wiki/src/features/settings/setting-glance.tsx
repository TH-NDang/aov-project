import type { CSSProperties } from "react"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiText } from "../../context/wiki-context"
import type { Setting, SettingOption, Words } from "../../lib/game-settings/settings-types"
import "./setting-glance.css"

/** The game's marks on an option: its default and the one it suggests for the reader's device. */
export function OptionMarks({ option }: { option: SettingOption }) {
  const text = useWikiText()
  if (!option.isDefault && !option.suggested) return null
  return (
    <span className="wiki-option-marks">
      {option.isDefault && <span data-mark="default">{text("Mặc định", "Default")}</span>}
      {option.suggested && <span data-mark="suggested">{text("Game gợi ý", "Suggested")}</span>}
    </span>
  )
}

/**
 * Options as plates side by side, to read rather than press: the name, the game's small line under it, its marks,
 * and what the game says of it. Plates with the game's words line up one under the other.
 */
export function OptionPlates({ options }: { options: readonly SettingOption[] }) {
  const text = useWikiText()
  return (
    <ul
      className="wiki-option-plates"
      data-count={options.length}
      data-worded={options.some((option) => option.hint) || undefined}
    >
      {options.map((option) => (
        <li key={option.label[1]} data-default={option.isDefault || undefined}>
          <strong>{text(...option.label)}</strong>
          {option.note && <span className="wiki-option-note">{text(...option.note)}</span>}
          <OptionMarks option={option} />
          {option.hint && <p>{text(...option.hint)}</p>}
        </li>
      ))}
    </ul>
  )
}

/** A slider with named steps, as bars that grow from its lowest step to its highest, each named under its bar. */
export function ScaleSteps({ options }: { options: readonly SettingOption[] }) {
  const text = useWikiText()
  return (
    <ol className="wiki-scale-steps" style={{ "--steps": options.length } as CSSProperties}>
      {options.map((option, index) => (
        <li
          key={option.label[1]}
          data-default={option.isDefault || undefined}
          style={{ "--height": `${Math.round(((index + 1) / options.length) * 100)}%` } as CSSProperties}
        >
          <span className="wiki-scale-bar" aria-hidden="true" />
          <span className="wiki-scale-name">{text(...option.label)}</span>
          {option.isDefault && <span className="sr-only">{text("(mặc định)", "(default)")}</span>}
        </li>
      ))}
    </ol>
  )
}

/** A slider without named steps, as a wedge that widens from its low end to its high end. */
export function LevelWedge({ low, high }: { low: Words; high: Words }) {
  const text = useWikiText()
  return (
    <p className="wiki-level-wedge">
      <span>{text(...low)}</span>
      <i aria-hidden="true" />
      <span>{text(...high)}</span>
    </p>
  )
}

/** The options of a plain setting as small chips, the default one with a tick. */
export function OptionChips({ setting }: { setting: Setting }) {
  const text = useWikiText()
  if (setting.kind === "toggle") return null
  if (setting.kind === "level") return <LevelWedge low={setting.low} high={setting.high} />
  return (
    <ul className="wiki-option-chips">
      {setting.options.map((option) => (
        <li key={option.label[1]} data-default={option.isDefault || undefined}>
          {option.isDefault && <WikiIcon name="check" size={13} />}
          {text(...option.label)}
          {option.note && <small>{text(...option.note)}</small>}
          {option.isDefault && <span className="sr-only">{text("(mặc định)", "(default)")}</span>}
        </li>
      ))}
    </ul>
  )
}

/** What a setting's options look like at a glance on a card: plates, growing steps or a wedge; nothing for on/off. */
export function SettingGlance({ setting }: { setting: Setting }) {
  if (setting.kind === "choice") return <OptionPlates options={setting.options} />
  if (setting.kind === "scale") return <ScaleSteps options={setting.options} />
  if (setting.kind === "level") return <LevelWedge low={setting.low} high={setting.high} />
  return null
}
