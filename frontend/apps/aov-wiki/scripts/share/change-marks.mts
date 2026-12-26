/**
 * The mark of each kind of change on a drawn card: the shapes and colors of the app's `ChangeKindMark`, whose icons are
 * React components a canvas cannot draw. The paths are those of the same Lucide icons, on their 24-pixel square, and
 * of the falling star of Game Icons on its square of 512.
 */
import { Path2D, type SKRSContext2D } from "@napi-rs/canvas"
import { changeKindTone } from "@aov/ui/lib/change-kinds"
import { TEXT } from "./canvas.mts"

// Red for stronger and green for weaker, as players here read them. A canvas cannot read the shared tokens, so
// `pnpm lint` keeps these the same as `--aov-wiki-danger`, `-success`, `-warning` and `-info` of tokens.css.
const STRONGER = "#ff7d7d"
const WEAKER = "#52e0a0"
const REWORKED = "#e8c078"
const ADJUSTED = "#8db9ff"
const TONES = { new: TEXT, rework: REWORKED, up: STRONGER, down: WEAKER, adjust: ADJUSTED } as const

export const toneOf = (kind: string) => (kind === "REMOVED" ? TONES.up : TONES[changeKindTone(kind)])

const RISE = "M22 7 13.5 15.5 8.5 10.5 2 17M16 7h6v6"
const FALL = "M22 17 13.5 8.5 8.5 13.5 2 7M16 17h6v-6"
const SLIDERS = "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4"
const PATHS: Record<string, string> = {
  BUFF: RISE,
  NERF: FALL,
  REWORK:
    "m15 12-8.373 8.373a1 1 0 1 1-3-3L12 9M18 15l4-4M21.5 11.5l-1.914-1.914A2 2 0 0 1 19 8.172V7l-2.26-2.26a6 6 0 0 0-4.202-1.756L9 2.96l.92.82A6.18 6.18 0 0 1 12 8.4V10l2 2h1.172a2 2 0 0 1 1.414.586L18.5 14.5",
  BALANCE:
    "m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1ZM2 16l3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1ZM7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2",
  FIX: "M15 7.13V6a3 3 0 0 0-5.14-2.1L8 2M14.12 3.88 16 2M22 13h-4v-2a4 4 0 0 0-4-4h-1.3M20.97 5c0 2.1-1.6 3.8-3.5 4M2 2l20 20M7.7 7.7A4 4 0 0 0 6 11v3a6 6 0 0 0 11.13 3.13M12 20v-8M6 13H2M3 21c0-2.1 1.7-3.9 3.8-4",
  REMOVED: "M5 12h14",
  UPDATED:
    "M12 20h9M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854zM15 5l3 3",
}
const STAR =
  "m166.4 25.64l-12.8 12.72l160 160.04l12.8-12.8zm-32 95.96L128 128l-6.4 6.4l160 160l12.8-12.8zm-96.08 32L25.6 166.4l160 160l12.8-12.8zm314.78 86.6l-29.4 84.1l-85.4 26l71 54l-1.7 89.2l73.2-50.8l84.4 29.1l-25.7-85.3l53.8-71.2l-89.1-2z"
const ARRIVALS = new Set(["ADDED", "RELEASE", "NEW_FORM"])

/** The mark in a disc of `size`, its top left corner at `x`, `y`; `ground` is what the disc stands on. */
export function changeMark(
  context: SKRSContext2D,
  kind: string,
  x: number,
  y: number,
  size: number,
  ground = "#1b1f27",
) {
  const tone = toneOf(kind)
  context.save()
  context.beginPath()
  context.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2)
  context.fillStyle = ground
  context.fill()
  context.globalAlpha = 0.2
  context.fillStyle = tone
  context.fill()
  context.globalAlpha = 1
  const glyph = size * 0.62
  context.translate(x + (size - glyph) / 2, y + (size - glyph) / 2)
  if (ARRIVALS.has(kind)) {
    context.scale(glyph / 512, glyph / 512)
    context.fillStyle = tone
    context.fill(new Path2D(STAR))
  } else {
    context.scale(glyph / 24, glyph / 24)
    context.lineWidth = 2.75
    context.lineCap = "round"
    context.lineJoin = "round"
    context.strokeStyle = tone
    context.stroke(new Path2D(PATHS[kind] ?? (kind === "BUG_FIX" ? PATHS.FIX! : SLIDERS)))
  }
  context.restore()
}
