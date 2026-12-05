import { Segmented } from "@/components/segmented"
import type { RedrawInk, RedrawOptions } from "../model/logo-redraw"

export type RedrawSettings = Required<Pick<RedrawOptions, "ink" | "white" | "outline" | "smoothing">>

const INK_LABELS = [
  ["COLOUR", "Khối màu"],
  ["LIGHT", "Nét sáng"],
] as const satisfies readonly (readonly [RedrawInk, string])[]

/**
 * Where a redraw starts: the coloured blocks with their white letters open, or, from the version for a dark ground, the
 * whole shape, since that version writes its letters in white.
 */
export function startingSettings(ink: RedrawInk, dark: boolean, smoothing = 0.9): RedrawSettings {
  return ink === "LIGHT"
    ? { ink, white: 0.08, outline: 0, smoothing }
    : { ink, white: dark ? 1 : 0.72, outline: 0, smoothing }
}

/** How the redraw reads the logo; every change redraws it at once. */
export function RedrawControls({
  settings,
  dark,
  disabled,
  onChange,
}: {
  settings: RedrawSettings
  /** Whether the redraw reads the version for a dark ground, which starts as one block. */
  dark: boolean
  disabled: boolean
  onChange: (settings: RedrawSettings) => void
}) {
  const { ink, white, outline, smoothing } = settings
  const light = ink === "LIGHT"
  return (
    <div className="grid gap-2">
      <Segmented
        label="Cách vẽ lại"
        value={ink}
        options={INK_LABELS}
        onChange={(next) => onChange(startingSettings(next, dark, smoothing))}
      />
      <p className="type-meta">
        {light
          ? "Phần sáng thành nét, phần đen để trống, như linh vật vẽ nét trắng."
          : "Phần màu thành khối, chữ trắng trong khối để trống."}
      </p>
      <Slider
        label={
          light
            ? `Ngưỡng sáng: ${white.toFixed(2)}`
            : white >= 1
              ? "Ngưỡng sáng: cả khối"
              : `Ngưỡng sáng: ${white.toFixed(2)}`
        }
        min={light ? 0.02 : 0.4}
        max={light ? 0.6 : 1}
        step={0.02}
        value={white}
        disabled={disabled}
        onChange={(next) => onChange({ ...settings, white: next })}
      />
      {light && (
        <Slider
          label={`Viền ngoài: ${(outline * 100).toFixed(1)}%`}
          min={0}
          max={0.04}
          step={0.002}
          value={outline}
          disabled={disabled}
          onChange={(next) => onChange({ ...settings, outline: next })}
        />
      )}
      <Slider
        label={`Độ mượt nét: ${smoothing.toFixed(1)}`}
        min={0.3}
        max={1.6}
        step={0.1}
        value={smoothing}
        disabled={disabled}
        onChange={(next) => onChange({ ...settings, smoothing: next })}
      />
    </div>
  )
}

function Slider({
  label,
  onChange,
  ...range
}: {
  label: string
  min: number
  max: number
  step: number
  value: number
  disabled: boolean
  onChange: (value: number) => void
}) {
  return (
    <label className="grid gap-1">
      <span className="type-meta">{label}</span>
      <input type="range" {...range} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  )
}
