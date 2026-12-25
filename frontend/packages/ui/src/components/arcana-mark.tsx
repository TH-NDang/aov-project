import { useId, type CSSProperties } from "react"
import {
  ARCANA_DISC_BOX,
  ARCANA_DISC_RIM,
  ARCANA_MARK_SYMBOLS,
  ARCANA_MARK_TONES,
  ARCANA_SYMBOL_LINE as line,
} from "@aov/ui/lib/arcana-marks"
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

/**
 * The mark of a group of arcana that look alike: the symbol they share, as the game draws it, with one line running
 * around it a little off its edge, as the game rings its symbols. The mark of a whole color is the game's arcana disc
 * with its gold rim and nothing on it. Both keep the game's tones, so they read the same on light and dark pages.
 */
export function ArcanaMark({ color, symbol, size = "1em", title, className, style }: ArcanaMarkProps) {
  // Gradient ids are per mark: a list shows many at once.
  const id = `am${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const tone = ARCANA_MARK_TONES[color]
  const shape = symbol ? ARCANA_MARK_SYMBOLS[color][symbol] : undefined
  return (
    <svg
      viewBox={(shape?.box ?? ARCANA_DISC_BOX).join(" ")}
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
            {/* The plain line is the outline grown by the gap and the width, less the outline grown by the gap. */}
            {!shape.line && (
              <mask
                id={`${id}-line`}
                maskUnits="userSpaceOnUse"
                x={shape.box[0]}
                y={shape.box[1]}
                width={shape.box[2]}
                height={shape.box[3]}
              >
                <path
                  d={shape.path}
                  fill="#fff"
                  stroke="#fff"
                  strokeWidth={2 * (line.gap + line.width) * shape.box[2]}
                  strokeLinejoin="round"
                />
                <path
                  d={shape.path}
                  fill="#000"
                  stroke="#000"
                  strokeWidth={2 * line.gap * shape.box[2]}
                  strokeLinejoin="round"
                />
              </mask>
            )}
          </defs>
          {shape.line ? (
            <path d={shape.line} fill={tone.line} fillRule="evenodd" />
          ) : (
            <rect
              x={shape.box[0]}
              y={shape.box[1]}
              width={shape.box[2]}
              height={shape.box[3]}
              fill={tone.line}
              mask={`url(#${id}-line)`}
            />
          )}
          <path d={shape.path + (shape.holes ?? "")} fill={`url(#${id}-symbol)`} fillRule="evenodd" />
        </>
      ) : (
        <>
          <defs>
            <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={ARCANA_DISC_RIM[0]} />
              <stop offset=".45" stopColor={ARCANA_DISC_RIM[1]} />
              <stop offset="1" stopColor={ARCANA_DISC_RIM[2]} />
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
