import { useEffect, useState, type CSSProperties, type RefObject } from "react"
import { Popover, PopoverContent, PopoverTrigger } from "@aov/ui/components/public-overlay"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import "./section-nav.css"

/** A part of the page the list leads to: an element that says its name with `data-toc`, and how deep it stands. */
type Mark = { element: HTMLElement; label: string; level: 1 | 2 }

/** The list says nothing a reader could not find by scrolling a few times. */
const LEAST_MARKS = 3

/**
 * The parts of the page under `root` in the order they stand from the top, those not drawn left out. Where a page has
 * two columns, their parts interleave as a reader meets them, not in the order of the markup.
 */
function readMarks(root: HTMLElement): Mark[] {
  return [...root.querySelectorAll<HTMLElement>("[data-toc]")]
    .filter((element) => !!element.dataset.toc && element.getClientRects().length > 0)
    .map((element) => ({ element, top: element.getBoundingClientRect().top }))
    .sort((one, other) => one.top - other.top)
    .map(({ element }) => ({ element, label: element.dataset.toc!, level: element.dataset.tocLevel === "2" ? 2 : 1 }))
}

const sameMarks = (one: Mark[], other: Mark[]) =>
  one.length === other.length &&
  one.every(
    (mark, index) =>
      mark.element === other[index]!.element &&
      mark.label === other[index]!.label &&
      mark.level === other[index]!.level,
  )

/**
 * The parts of the page, read again whenever what is under `root` changes, as a tab or a filter redraws it, and when
 * the window changes size, which can move the parts of two columns past each other.
 */
function useMarks(root: RefObject<HTMLElement | null>) {
  const [marks, setMarks] = useState<Mark[]>([])
  useEffect(() => {
    const element = root.current
    if (!element) return
    let frame = 0
    const read = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const next = readMarks(element)
        setMarks((known) => (sameMarks(known, next) ? known : next))
      })
    }
    read()
    const watch = new MutationObserver(read)
    watch.observe(element, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-toc", "data-toc-level", "hidden"],
    })
    window.addEventListener("resize", read)
    return () => {
      watch.disconnect()
      window.removeEventListener("resize", read)
      cancelAnimationFrame(frame)
    }
  }, [root])
  return marks
}

/**
 * The part being read: the last one whose top has passed the upper third of the window, or the last of all once the
 * page is scrolled to its end, where a short last part never reaches that line.
 */
function useReading(marks: Mark[]) {
  const [reading, setReading] = useState(0)
  useEffect(() => {
    if (!marks.length) return
    let frame = 0
    const read = () => {
      frame = 0
      const line = window.innerHeight / 3
      const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
      let index = 0
      marks.forEach((mark, at) => {
        if (mark.element.getBoundingClientRect().top <= line) index = at
      })
      setReading(end ? marks.length - 1 : index)
    }
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(read)
    }
    read()
    window.addEventListener("scroll", soon, { passive: true })
    window.addEventListener("resize", soon)
    return () => {
      window.removeEventListener("scroll", soon)
      window.removeEventListener("resize", soon)
      cancelAnimationFrame(frame)
    }
  }, [marks])
  return reading
}

/**
 * Whether the floating button steps aside: while the page scrolls down it tucks into the edge of the screen, out of
 * the reader's way; it comes back as soon as the page scrolls up, or a moment after the scrolling stops.
 */
function useTucked() {
  const [tucked, setTucked] = useState(false)
  useEffect(() => {
    let last = window.scrollY
    let timer = 0
    const moved = () => {
      const delta = window.scrollY - last
      last = window.scrollY
      window.clearTimeout(timer)
      if (delta < -2) return setTucked(false)
      if (delta > 2) setTucked(true)
      timer = window.setTimeout(() => setTucked(false), 700)
    }
    window.addEventListener("scroll", moved, { passive: true })
    return () => {
      window.removeEventListener("scroll", moved)
      window.clearTimeout(timer)
    }
  }, [])
  return tucked
}

/**
 * How far the floating button stands above the bottom of the screen: over the music player where the player spans the
 * bottom, as on a phone, so neither covers the other.
 */
function useLift() {
  const [lift, setLift] = useState(0)
  useEffect(() => {
    const deck = document.querySelector<HTMLElement>(".hub-music")
    if (!deck) return
    const read = () => {
      const box = deck.getBoundingClientRect()
      const under = !deck.hidden && box.height > 0 && box.right > window.innerWidth - 96
      // The player sits on the phone bar while the bar shows, which the button already stands above (section-nav.css).
      setLift(under ? box.height : 0)
    }
    read()
    const watch = new ResizeObserver(read)
    watch.observe(deck)
    const attributes = new MutationObserver(read)
    attributes.observe(deck, { attributes: true, attributeFilter: ["hidden", "data-folded"] })
    window.addEventListener("resize", read)
    return () => {
      watch.disconnect()
      attributes.disconnect()
      window.removeEventListener("resize", read)
    }
  }, [])
  return lift
}

/**
 * Where the parts of a long page are, to go straight to one. Beside the page where the window leaves room on its right,
 * a list that follows the reading; elsewhere, as on a phone, a round button that floats in the corner, tucks into the
 * edge while the page scrolls down and opens the same list. A page with fewer than three parts has neither.
 */
export function SectionNav({ root }: { root: RefObject<HTMLElement | null> }) {
  const { text } = useStreamLocale()
  const marks = useMarks(root)
  const reading = useReading(marks)
  const tucked = useTucked()
  const lift = useLift()
  const [open, setOpen] = useState(false)
  if (marks.length < LEAST_MARKS) return null
  const title = text("Trên trang này", "On this page")
  const go = (mark: Mark) => {
    setOpen(false)
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    mark.element.scrollIntoView({ behavior: calm ? "instant" : "smooth", block: "start" })
  }
  const list = (
    <ol className="tn-toc-list">
      {marks.map((mark, index) => (
        <li key={index} data-level={mark.level}>
          <Tip label={mark.label}>
            <button type="button" aria-current={index === reading ? "location" : undefined} onClick={() => go(mark)}>
              {mark.label}
            </button>
          </Tip>
        </li>
      ))}
    </ol>
  )
  return (
    <>
      <nav className="tn-toc-rail" aria-label={title}>
        <p aria-hidden="true">{title}</p>
        {list}
      </nav>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="tn-toc-fab"
            data-tucked={(tucked && !open) || undefined}
            style={{ "--toc-lift": `${lift}px` } as CSSProperties}
            aria-label={title}
          >
            <StreamIcon name="list" size={20} />
          </button>
        </PopoverTrigger>
        <PopoverContent
          side="top"
          align="end"
          sideOffset={10}
          collisionPadding={12}
          className="hub-popover tn-toc-sheet"
          drawerTitle={title}
        >
          <nav aria-label={title}>{list}</nav>
        </PopoverContent>
      </Popover>
    </>
  )
}
