import { useRef, useState, type MouseEvent, type ReactElement, type ReactNode } from "react"
import { Tooltip, TooltipContent, TooltipTrigger } from "@aov/ui/components/tooltip"
import { isCutShort } from "@aov/ui/lib/cut-short"
import "./stream-tip.css"

/** What a press on the trigger already does, which a tap then leaves alone. */
const PRESSABLE = "a, button, [role='button'], [role='link'], label, input, select, textarea, summary"

/** Words as a reader compares them: spaces of any kind and number count as one. */
const flat = (words: string | null | undefined) => (words ?? "").replace(/\s+/g, " ").trim()

/** The words an element shows, without the tag a name may have after it. */
function shownWords(element: HTMLElement) {
  const words = flat(element.innerText)
  const tag = flat(element.querySelector<HTMLElement>(".name-tag")?.innerText)
  return tag && words.endsWith(` ${tag}`) ? words.slice(0, -tag.length - 1) : words
}

/**
 * Whether an element already shows a name whole: the words it shows are the name, and neither it nor any part of it is cut
 * short to fit, by an ellipsis, by lines left out or by being left out itself.
 */
function showsWhole(element: HTMLElement | null, name: ReactNode) {
  if (!element || typeof name !== "string" || shownWords(element) !== flat(name)) return false
  if (isCutShort(element)) return false
  return ![element, ...element.querySelectorAll<HTMLElement>("*")].some(
    (part) =>
      getComputedStyle(part).overflow !== "visible" &&
      (part.scrollWidth > part.clientWidth + 1 || part.scrollHeight > part.clientHeight + 1),
  )
}

/**
 * The one tip of the Stream: a small card in the page's ink that says what a mark, a number, a short form or a name cut
 * short stands for, shown while the pointer rests on it or the focus is on it, and opened by a tap where it does nothing
 * else, as on a phone. `label` is its bold first line and `line` a muted second one, when there is more to say. The
 * browser's own `title` box is not used in the Stream: it waits, looks like the system and never opens on a phone.
 *
 * With `cut` it is for a name that may not show whole: a short name in its place, an ellipsis, lines left out. It
 * opens only while the element does not show the name as it is, so a name that shows whole needs no tip. The element
 * keeps its own name for screen readers, which the tip describes.
 */
export function Tip({
  label,
  line,
  cut = false,
  side = "top",
  align = "center",
  disabled = false,
  className,
  children,
}: {
  label: ReactNode
  line?: ReactNode
  /** Opens only while the element does not show `label` whole. */
  cut?: boolean
  side?: "top" | "bottom" | "left" | "right"
  /** Where the card stands along the element: "start" keeps it inside a panel the element is at the edge of. */
  align?: "start" | "center" | "end"
  /** Leaves the element as it is, for one whose own words already say it. */
  disabled?: boolean
  /** A card of another shape, such as the long form of a short one. */
  className?: string
  /** One element that takes the pointer and holds its ref. */
  children: ReactElement
}) {
  // The trigger is typed as the button it may be; it is whatever element `children` is.
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  // A press first closes an open tip, so whether it was open is read before that.
  const wasOpen = useRef(false)
  if (disabled || label == null || label === "") return children
  const shows = (next: boolean) => next && (!cut || !showsWhole(trigger.current, label))
  const tap = (event: MouseEvent<HTMLButtonElement>) => {
    // A link or a button keeps its press; the tip only answers the pointer and the focus there.
    if (event.currentTarget.closest(PRESSABLE)) return
    event.preventDefault()
    setOpen(shows(!wasOpen.current))
  }
  return (
    // The card holds nothing to press, so it goes as soon as the pointer leaves the element instead of lingering over
    // its neighbours while the pointer heads its way.
    <Tooltip open={open} onOpenChange={(next) => setOpen(shows(next))} disableHoverableContent>
      <TooltipTrigger asChild ref={trigger} onPointerDown={() => (wasOpen.current = open)} onClick={tap}>
        {children}
      </TooltipTrigger>
      <TooltipContent side={side} align={align} sideOffset={6} collisionPadding={8} className={className ?? "hub-tip"}>
        <b>{label}</b>
        {line && <span>{line}</span>}
      </TooltipContent>
    </Tooltip>
  )
}
