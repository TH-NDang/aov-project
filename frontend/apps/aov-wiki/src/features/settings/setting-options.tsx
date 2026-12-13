import type { CSSProperties } from "react"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiText } from "../../context/wiki-context"
import { TOGGLE_OPTIONS } from "../../lib/game-settings/settings-catalog"
import { LEVEL_STEPS, type LevelSetting, type SettingOption } from "../../lib/game-settings/settings-types"
import { SettingArt } from "./setting-pictures"
import "./setting-options.css"

export interface OptionProps {
  /** The value picked, if any. */
  value: number | undefined
  /** Picks a value; null clears the setting. Picking the value already picked clears it too. */
  onPick: (value: number | null) => void
  /** The id of the setting's name, which names the group of buttons. */
  labelledBy: string
  /** Smaller buttons, for a line of a list. */
  compact?: boolean
}

/** The small words under an option: the game's second line, and whether it is the game's default or suggestion. */
function OptionNotes({ option }: { option: SettingOption }) {
  const text = useWikiText()
  if (!option.note && !option.isDefault && !option.suggested) return null
  return (
    <span className="wiki-setting-option-notes">
      {option.note && <span>{text(...option.note)}</span>}
      {option.isDefault && <span className="wiki-setting-default">{text("Mặc định", "Default")}</span>}
      {option.suggested && <span className="wiki-setting-default">👍 {text("Gợi ý", "Suggested")}</span>}
    </span>
  )
}

/** Options as tiles, each with its picture and the game's words about it, for settings whose options look different. */
export function OptionTiles({
  options,
  value,
  onPick,
  labelledBy,
}: OptionProps & { options: readonly SettingOption[] }) {
  const text = useWikiText()
  const tall = options.some((option) => option.picture?.shape === "tall")
  return (
    <div
      className="wiki-setting-tiles"
      role="group"
      aria-labelledby={labelledBy}
      data-tall={tall || undefined}
      style={{ "--tiles": options.length } as CSSProperties}
    >
      {options.map((option, index) => {
        const picked = value === index
        return (
          <button
            key={index}
            type="button"
            className="wiki-setting-tile"
            aria-pressed={picked}
            onClick={() => onPick(picked ? null : index)}
          >
            {option.picture && <SettingArt picture={option.picture} />}
            {picked && (
              <span className="wiki-setting-tile-check" aria-hidden="true">
                <WikiIcon name="check" size={14} />
              </span>
            )}
            <span className="wiki-setting-tile-text">
              <span className="wiki-setting-tile-label">
                <span className="wiki-setting-dot" aria-hidden="true" />
                {text(...option.label)}
              </span>
              <OptionNotes option={option} />
              {option.hint && <span className="wiki-setting-tile-hint">{text(...option.hint)}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** Options as a row of pills with the game's round marks, for settings whose options are a word each. */
export function OptionPills({
  options,
  value,
  onPick,
  labelledBy,
  compact = false,
}: OptionProps & { options: readonly SettingOption[] }) {
  const text = useWikiText()
  return (
    <div className="wiki-setting-pills" role="group" aria-labelledby={labelledBy} data-compact={compact || undefined}>
      {options.map((option, index) => {
        const picked = value === index
        return (
          <button
            key={index}
            type="button"
            className="wiki-setting-pill"
            aria-pressed={picked}
            onClick={() => onPick(picked ? null : index)}
          >
            <span className="wiki-setting-dot" aria-hidden="true" />
            <span className="wiki-setting-pill-text">
              {text(...option.label)}
              <OptionNotes option={option} />
            </span>
          </button>
        )
      })}
    </div>
  )
}

export const TogglePills = (props: OptionProps) => <OptionPills {...props} options={TOGGLE_OPTIONS} />

/** A slider with named steps, as the game draws it: a rail with a stop per step, filled up to the step picked. */
export function ScaleRail({ options, value, onPick, labelledBy }: OptionProps & { options: readonly SettingOption[] }) {
  const text = useWikiText()
  const last = options.length - 1
  return (
    <div
      className="wiki-setting-rail"
      role="group"
      aria-labelledby={labelledBy}
      data-picked={value !== undefined || undefined}
      style={{ "--steps": options.length, "--fill": value === undefined ? 0 : value / last } as CSSProperties}
    >
      <span className="wiki-setting-rail-track" aria-hidden="true" />
      {options.map((option, index) => {
        const picked = value === index
        return (
          <button
            key={index}
            type="button"
            className="wiki-setting-stop"
            aria-pressed={picked}
            data-passed={value !== undefined && index < value ? "" : undefined}
            onClick={() => onPick(picked ? null : index)}
          >
            <span className="wiki-setting-stop-mark" aria-hidden="true" />
            <span className="wiki-setting-stop-label">
              {text(...option.label)}
              <OptionNotes option={option} />
            </span>
          </button>
        )
      })}
    </div>
  )
}

/** A slider without named steps, read in ten steps between its two ends. Until it is moved it shows no value. */
export function LevelSlider({ setting, value, onPick, labelledBy }: OptionProps & { setting: LevelSetting }) {
  const text = useWikiText()
  const picked = value !== undefined
  return (
    <div className="wiki-setting-level" data-picked={picked || undefined}>
      <span className="wiki-setting-level-end">{text(...setting.low)}</span>
      <input
        type="range"
        min={0}
        max={LEVEL_STEPS}
        step={1}
        value={value ?? LEVEL_STEPS / 2}
        aria-labelledby={labelledBy}
        aria-valuetext={picked ? `${value}/${LEVEL_STEPS}` : text("Chưa chọn", "Not set")}
        style={{ "--fill": (value ?? 0) / LEVEL_STEPS } as CSSProperties}
        onChange={(event) => onPick(Number(event.currentTarget.value))}
        // A tap on the thumb of an untouched slider changes nothing, so it picks the middle.
        onPointerUp={() => !picked && onPick(LEVEL_STEPS / 2)}
        onKeyUp={(event) => !picked && event.key === "Enter" && onPick(LEVEL_STEPS / 2)}
      />
      <span className="wiki-setting-level-end">{text(...setting.high)}</span>
      <span className="wiki-setting-level-value" aria-hidden="true">
        {picked ? `${value}/${LEVEL_STEPS}` : "–"}
      </span>
      {picked && (
        <button
          type="button"
          className="wiki-setting-level-clear"
          aria-label={text("Bỏ chọn", "Clear")}
          onClick={() => onPick(null)}
        >
          <WikiIcon name="close" size={14} />
        </button>
      )}
    </div>
  )
}
