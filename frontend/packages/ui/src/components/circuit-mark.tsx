import type { CSSProperties } from "react"
import {
  CIRCUIT_MARK_PRIMARY,
  CIRCUIT_MARK_SECONDARY,
  circuitMarkFill,
  circuitMarks,
  type CircuitMarkId,
} from "../lib/circuit-marks"

type CircuitMarkProps = {
  mark: CircuitMarkId
  /** Width and height of the square the mark is fitted into; the mark keeps its proportions. */
  size?: number | string
  /** Shown to screen readers; without it the mark is decoration. */
  title?: string
  /** Draw the logo's own colours instead of the colour of the text around it. */
  brand?: boolean
  className?: string
  style?: CSSProperties
}

/**
 * A tournament circuit's mark without its wordmark. It takes the colour of the text around it (`color`); a two-colour
 * mark gives its second part `--circuit-mark-secondary` when that is set, and `--circuit-mark-primary` overrides both.
 */
export function CircuitMark({ mark, size = "1em", title, brand = false, className, style }: CircuitMarkProps) {
  const shape = circuitMarks[mark]
  const colors = brand ? shape.colors : undefined
  const tones = colors && {
    [CIRCUIT_MARK_PRIMARY]: colors.primary,
    [CIRCUIT_MARK_SECONDARY]: colors.secondary ?? colors.primary,
  }
  return (
    <svg
      viewBox={shape.viewBox}
      width={size}
      height={size}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      className={className}
      style={tones ? ({ ...tones, ...style } as CSSProperties) : style}
    >
      {shape.parts.map((part, index) => (
        <path key={index} d={part.d} fill={circuitMarkFill(part)} fillRule="evenodd" />
      ))}
    </svg>
  )
}
