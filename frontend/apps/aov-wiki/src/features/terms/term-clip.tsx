import { useState, type RefObject } from "react"
import { Dialog, DialogTrigger } from "@aov/ui/components/public-overlay"
import { useMediaQuery } from "../../lib/use-media-query"
import { useWikiText } from "../../context/wiki-context"
import { WikiIcon } from "../../components/wiki-icon"
import type { ClipReading } from "./term-clip-model"
import { ClipCaption, ClipPace, ClipPicture } from "./term-clip-parts"
import { TermClipView } from "./term-clip-view"
import "./term-clip.css"

/** The clip on a term's card, with what each of its pictures shows. Pressing it opens it large. */
export function TermClipFigure({
  clip,
  name,
  color,
  playing,
  frame,
}: {
  clip: ClipReading
  name: string
  /** The term's colour, for the large view: it opens outside the card, which holds the colour. */
  color?: string
  playing: boolean
  frame: RefObject<HTMLButtonElement | null>
}) {
  const text = useWikiText()
  const still = useMediaQuery("(prefers-reduced-motion: reduce)")
  const [open, setOpen] = useState(false)
  const on = playing && !open
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <figure className="wiki-term-clip" data-single={clip.sides.length === 1 ? "" : undefined}>
        <DialogTrigger asChild>
          <button
            type="button"
            ref={frame}
            className="wiki-term-clip-open"
            aria-label={text(`Xem lớn: ${name}`, `Enlarge: ${name}`)}
          >
            <ClipPicture clip={clip} on={on} frameWidth={clip.sides.length === 1 ? 384 : 768} />
            <ClipPace speed={clip.speed} />
            {/* Never without a mark: a clip that already plays would look like there is nothing to press. */}
            <span className="wiki-term-clip-mark" data-still={on ? undefined : ""} aria-hidden="true">
              <WikiIcon name={on ? "enlarge" : "play"} size={22} weight="bold" />
            </span>
          </button>
        </DialogTrigger>
        <figcaption>
          {clip.sides.map((side, position) => (
            <ClipCaption key={position} side={side} />
          ))}
        </figcaption>
      </figure>
      <TermClipView clip={clip} name={name} color={color} still={still} />
    </Dialog>
  )
}
