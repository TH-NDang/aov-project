import { useId, type CSSProperties } from "react"
import { ARCANA_DISC_BOX, ARCANA_MARK_SYMBOLS, ARCANA_MARK_TONES } from "@aov/ui/lib/arcana-marks"
import type { ArcanaSymbol } from "@aov/ui/lib/arcana-symbols"

type ArcanaColor = "RED" | "PURPLE" | "GREEN"

type ArcanaMarkProps = {
  color: ArcanaColor
  /** The group's symbol; without one, or with one the color does not have, the mark is the whole color's disc. */
  symbol?: ArcanaSymbol | null
  /** Width and height of the square the mark is drawn in. */
  size?: number | string
  /** Shown to screen readers; without it the mark is decoration. */
  title?: string
  className?: string
  style?: CSSProperties
}

/** The side of the square a group's symbol is fitted into, inside its ring. */
const SYMBOL_SIDE = 64

/** Moves a symbol from its own box into the middle of the mark, as large as the ring lets every symbol be. */
function fitted([left, top, side]: readonly [number, number, number, number]) {
  const scale = SYMBOL_SIDE / side
  const offset = (start: number) => (64 - scale * (start + side / 2)).toFixed(2)
  return `translate(${offset(left)} ${offset(top)}) scale(${scale.toFixed(4)})`
}

/**
 * The mark of a group of arcana that look alike: the symbol they share, as the game draws it, in a single ring line. The
 * mark of a whole color is the game's arcana disc with its gold rim and nothing on it. Both keep the game's tones, so
 * they read the same on light and dark pages.
 */
export function ArcanaMark({ color, symbol, size = "1em", title, className, style }: ArcanaMarkProps) {
  // Gradient ids are per mark: a list shows many at once.
  const id = `am${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const tone = ARCANA_MARK_TONES[color]
  const shape = symbol ? ARCANA_MARK_SYMBOLS[color][symbol] : undefined
  return (
    <svg
      viewBox={ARCANA_DISC_BOX.join(" ")}
      width={size}
      height={size}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      className={className}
      style={style}
      data-arcana-mark={shape ? `${color}-${symbol}` : color}
    >
      {shape ? (
        <>
          <defs>
            <linearGradient id={`${id}-symbol`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={tone.top} />
              <stop offset="1" stopColor={tone.bottom} />
            </linearGradient>
          </defs>
          <circle cx="64" cy="64" r="50" fill="none" stroke={`url(#${id}-symbol)`} strokeWidth="5" />
          <path d={shape.path} fill={`url(#${id}-symbol)`} transform={fitted(shape.box)} />
        </>
      ) : (
        <>
          <defs>
            <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#d2ad82" />
              <stop offset=".45" stopColor="#8c6747" />
              <stop offset="1" stopColor="#5e412d" />
            </linearGradient>
            <radialGradient id={`${id}-disc`} cx=".5" cy=".6" r=".6">
              <stop offset="0" stopColor={tone.glow} />
              <stop offset=".6" stopColor={tone.disc} />
              <stop offset="1" stopColor={tone.edge} />
            </radialGradient>
          </defs>
          <circle cx="64" cy="64" r="53.5" fill="#0a0103" />
          <circle cx="64" cy="64" r="51.5" fill={`url(#${id}-rim)`} />
          <circle cx="64" cy="64" r="48" fill="#1c0c08" opacity=".6" />
          <circle cx="64" cy="64" r="47" fill={`url(#${id}-disc)`} />
        </>
      )}
    </svg>
  )
}
