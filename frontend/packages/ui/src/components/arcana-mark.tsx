import { useId, type CSSProperties } from "react"
import { ARCANA_MARK_BOX, ARCANA_MARK_GEM, ARCANA_MARK_PICTURES, ARCANA_MARK_TONES } from "@aov/ui/lib/arcana-marks"
import type { ArcanaSymbol } from "@aov/ui/lib/arcana-symbols"

type ArcanaColor = "RED" | "PURPLE" | "GREEN"

type ArcanaMarkProps = {
  color: ArcanaColor
  /** The group's symbol; without one, or with one the color does not have, the mark stands for the whole color. */
  symbol?: ArcanaSymbol | null
  /** Width and height of the square the mark is drawn in. */
  size?: number | string
  /** Shown to screen readers; without it the mark is decoration. */
  title?: string
  className?: string
  style?: CSSProperties
}

/**
 * The mark of a group of arcana that look alike, or of a whole color, drawn as the game draws its arcana: a gold rim
 * around a disc of the color, a ring line, the group's line pattern and its symbol. It keeps the game's colors, so it
 * reads the same on light and dark pages.
 */
export function ArcanaMark({ color, symbol, size = "1em", title, className, style }: ArcanaMarkProps) {
  // Gradient ids are per mark: a list shows many at once.
  const id = `am${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const tone = ARCANA_MARK_TONES[color]
  const picture = symbol ? ARCANA_MARK_PICTURES[color][symbol] : undefined
  return (
    <svg
      viewBox={ARCANA_MARK_BOX.join(" ")}
      width={size}
      height={size}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      className={className}
      style={style}
      data-arcana-mark={picture ? `${color}-${symbol}` : color}
    >
      <defs>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d2ad82" />
          <stop offset=".45" stopColor="#8c6747" />
          <stop offset="1" stopColor="#5e412d" />
        </linearGradient>
        <radialGradient id={`${id}-disc`} cx=".5" cy=".62" r=".58">
          <stop offset="0" stopColor={tone.disc} />
          <stop offset=".65" stopColor={tone.disc} />
          <stop offset="1" stopColor={tone.edge} />
        </radialGradient>
        <linearGradient id={`${id}-symbol`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={tone.top} />
          <stop offset="1" stopColor={tone.bottom} />
        </linearGradient>
      </defs>
      <circle cx="64" cy="64" r="53.5" fill="#0a0103" />
      <circle cx="64" cy="64" r="51.5" fill={`url(#${id}-rim)`} />
      <circle cx="64" cy="64" r="48" fill="#1c0c08" opacity=".6" />
      <circle cx="64" cy="64" r="47" fill={`url(#${id}-disc)`} />
      <circle cx="64" cy="64" r="40.5" fill="none" stroke={tone.line} strokeWidth="2.2" />
      {picture ? (
        <>
          <path d={picture.pattern} fill={tone.line} fillRule="evenodd" />
          <path d={picture.symbol} fill={`url(#${id}-symbol)`} />
        </>
      ) : (
        <>
          <path d={ARCANA_MARK_GEM.stone} fill={`url(#${id}-symbol)`} />
          <path d={ARCANA_MARK_GEM.shade} fill="#000" opacity=".16" />
          <path
            d={ARCANA_MARK_GEM.facets}
            fill="none"
            stroke="#fff"
            strokeWidth="1.6"
            strokeLinejoin="round"
            opacity=".35"
          />
        </>
      )}
    </svg>
  )
}
