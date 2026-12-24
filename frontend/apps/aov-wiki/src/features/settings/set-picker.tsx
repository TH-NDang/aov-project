import { useRef } from "react"
import { WikiIcon } from "../../components/wiki-icon"
import { useWikiText } from "../../context/wiki-context"
import { LEVEL_STEPS, SWITCH_WORDS } from "../../lib/game-settings/settings-set"
import type { Setting, Words } from "../../lib/game-settings/settings-types"
import "./set-picker.css"

/**
 * What a reader picks for one setting of their set: the game's options as a row of boxes (Off and On for a switch),
 * or a slider of ten steps between the game's two ends. Nothing is picked until the reader picks; the picked box
 * pressed again lets the setting go, as does the slider's cross.
 */
export function SetPicker({
  setting,
  value,
  onPick,
}: {
  setting: Setting
  value: number | undefined
  onPick: (value: number | null) => void
}) {
  const text = useWikiText()
  const name = text(...setting.name)
  if (setting.kind === "level") return <LevelPicker setting={setting} value={value} onPick={onPick} />
  const labels: readonly Words[] =
    setting.kind === "toggle" ? SWITCH_WORDS : setting.options.map((option) => option.label)
  return (
    <div className="wiki-set-options" role="group" aria-label={name}>
      {labels.map((label, place) => (
        <button
          key={place}
          type="button"
          className="wiki-set-option"
          aria-pressed={value === place}
          onClick={() => onPick(value === place ? null : place)}
        >
          {text(...label)}
        </button>
      ))}
    </div>
  )
}

function LevelPicker({
  setting,
  value,
  onPick,
}: {
  setting: Extract<Setting, { kind: "level" }>
  value: number | undefined
  onPick: (value: number | null) => void
}) {
  const text = useWikiText()
  const slider = useRef<HTMLInputElement>(null)
  const unset = value === undefined
  return (
    <div className="wiki-set-level" data-unset={unset || undefined}>
      <span>{text(...setting.low)}</span>
      <input
        ref={slider}
        type="range"
        min={0}
        max={LEVEL_STEPS}
        step={1}
        value={value ?? LEVEL_STEPS / 2}
        aria-label={text(...setting.name)}
        aria-valuetext={unset ? text("Chưa chọn", "Not picked") : `${value}/${LEVEL_STEPS}`}
        onChange={(event) => onPick(Number(event.target.value))}
        // A first touch on the middle step changes nothing, yet it is a pick.
        onPointerUp={() => unset && slider.current && onPick(Number(slider.current.value))}
      />
      <span>{text(...setting.high)}</span>
      <output>{unset ? "–" : `${value}/${LEVEL_STEPS}`}</output>
      <button
        type="button"
        className="wiki-set-let-go"
        aria-label={text("Bỏ chọn", "Let go")}
        disabled={unset}
        onClick={() => onPick(null)}
      >
        <WikiIcon name="close" size={14} />
      </button>
    </div>
  )
}
