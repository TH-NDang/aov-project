import { useRef, useState } from "react"
import { cn } from "@aov/ui/lib/utils"
import { LabelMarkGlyphArt, type LabelMarkGlyph } from "./label-mark-glyphs"
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip"
import "./label-mark.css"

export type { LabelMarkGlyph }

/**
 * The metal a mark is lettered in, one per kind of label: honours gold, formats lavender, live red, new jade, a game
 * lost cold steel…
 */
export type LabelMarkTone = "gold" | "champagne" | "lavender" | "live" | "jade" | "violet" | "silver" | "steel"

/**
 * How a mark is drawn: `glyph` is its picture alone, `word` the short word lettered as the game letters its event
 * marks, `ribbon` the picture in a socket before the word on a ribbon.
 */
export type LabelMarkLook = "glyph" | "word" | "ribbon"

/**
 * What a mark shows: its short word, its picture (and the figure in it) and its tone. A `plain` mark is no honour: its
 * word is lettered without the burst of light behind it and the tail of the large one.
 */
export type LabelMarkFace = {
  word: string
  glyph: LabelMarkGlyph
  tone: LabelMarkTone
  figure?: string
  plain?: boolean
}

/**
 * How a team came out of a game, as the game says it when it ends: VICTORY in the gold of an honour for the team that
 * won it, DEFEAT in plain steel for the one that lost it. Every app that shows a game's result uses these two.
 */
export const RESULT_FACES = {
  victory: { word: "VICTORY", glyph: "victory", tone: "gold" },
  defeat: { word: "DEFEAT", glyph: "defeat", tone: "steel", plain: true },
} as const satisfies Record<"victory" | "defeat", LabelMarkFace>

const GLYPH_SIZE = { small: 20, large: 44 } as const
const SOCKET_SIZE = { small: 18, large: 34 } as const

/** The small round "i" on a mark's corner that says pressing or pointing at it tells more. */
function InfoPip() {
  return (
    <svg viewBox="0 0 10 10" className="aov-mark-pip" aria-hidden="true">
      <circle cx="5" cy="5" r="4.6" />
      <circle cx="5" cy="2.9" r="0.85" className="aov-mark-pip-ink" />
      <rect x="4.25" y="4.2" width="1.5" height="3.6" rx="0.6" className="aov-mark-pip-ink" />
    </svg>
  )
}

/**
 * A short label drawn as a mark of the game, in one of three looks. Only the picture: a screen reader hears nothing
 * from it, so what holds it says the label (`LabelMarkTip` does). `pip` adds the small "i" that says it tells more.
 * The place it stands in may size its word with --aov-mark-size.
 */
export function LabelMark({
  face,
  look = "word",
  size = "small",
  pip = false,
}: {
  face: LabelMarkFace
  look?: LabelMarkLook
  size?: "small" | "large"
  pip?: boolean
}) {
  const { word, glyph, tone, figure, plain } = face
  const letters = [...word]
  return (
    <span
      className="aov-mark"
      data-look={look}
      data-tone={tone}
      data-size={size}
      data-plain={plain || undefined}
      aria-hidden="true"
    >
      {look === "glyph" && <LabelMarkGlyphArt glyph={glyph} figure={figure} size={GLYPH_SIZE[size]} />}
      {look === "word" && (
        <>
          {!plain && <span className="aov-mark-burst" />}
          <span className="aov-mark-word">
            {letters[0]}
            <span>{letters.slice(1).join("")}</span>
          </span>
        </>
      )}
      {look === "ribbon" && (
        <>
          <span className="aov-mark-socket">
            <LabelMarkGlyphArt glyph={glyph} figure={figure} size={SOCKET_SIZE[size]} />
          </span>
          <span className="aov-mark-ribbon">
            <span className="aov-mark-word">{word}</span>
            {pip && <InfoPip />}
          </span>
        </>
      )}
      {pip && look !== "ribbon" && <InfoPip />}
    </span>
  )
}

/**
 * A mark that says what it stands for when it is pointed at, focused or tapped: its own panel opens beside it with the
 * mark drawn large, `long` (what the label stands for) and `more` (one line on what it means). It is an `<abbr>` that
 * screen readers read with its long form. Inside a link or a button (`inside`) it cannot be a control of its own, so
 * there it only answers the pointer and a press goes on to the link; on a touch screen it wears no "i" there. The
 * panel draws the mark in `panelLook`, the ribbon unless said otherwise, so the picture and the word meet there even
 * where the place shows only one of them. An app themes the panel at its root with the --aov-mark-panel-* variables
 * and may add `panelClassName`.
 */
export function LabelMarkTip({
  face,
  long,
  more,
  look = "word",
  panelLook = "ribbon",
  inside = false,
  className,
  panelClassName,
}: {
  face: LabelMarkFace
  long: string
  more?: string
  look?: LabelMarkLook
  panelLook?: LabelMarkLook
  inside?: boolean
  className?: string
  panelClassName?: string
}) {
  const [open, setOpen] = useState(false)
  // A press first closes an open panel, so whether it was open is read before that.
  const wasOpen = useRef(false)
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <abbr
          className={cn("aov-mark-tip", className)}
          data-inside={inside || undefined}
          tabIndex={inside ? undefined : 0}
          onPointerDown={() => (wasOpen.current = open)}
          onClick={
            inside
              ? undefined
              : (event) => {
                  event.preventDefault()
                  setOpen(!wasOpen.current)
                }
          }
        >
          <LabelMark face={face} look={look} pip />
          <span className="sr-only">{`${face.word} (${long})`}</span>
        </abbr>
      </TooltipTrigger>
      <TooltipContent
        side="top"
        sideOffset={8}
        collisionPadding={10}
        className={cn("aov-mark-panel", panelClassName)}
        data-tone={face.tone}
      >
        <span className="aov-mark-panel-head">
          <LabelMark face={face} look={panelLook} size="large" />
        </span>
        <b>{long}</b>
        {more && <span className="aov-mark-panel-line">{more}</span>}
      </TooltipContent>
    </Tooltip>
  )
}
