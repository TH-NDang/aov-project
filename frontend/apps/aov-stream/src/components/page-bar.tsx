import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react"
import { useNavigate } from "react-router"
import { useScrollTuck } from "@aov/ui/hooks/use-scroll-tuck"
import { useWayOut } from "../lib/use-way-up"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
import { Tip } from "./stream-tip"
import "./page-bar.css"

/** The page's name in its head, which the bar watches, and the way the head hands it over. */
const WatchedName = createContext<HTMLElement | null>(null)
const HandName = createContext<((element: HTMLElement | null) => void) | null>(null)

/**
 * Where a page's bar and its head meet: the head hands over its name (`useBarName`), so that the bar can name the page
 * once that name has scrolled away under it. The shell holds it around both.
 */
export function PageBarFrame({ children }: { children: ReactNode }) {
  const [name, setName] = useState<HTMLElement | null>(null)
  return (
    <HandName value={setName}>
      <WatchedName value={name}>{children}</WatchedName>
    </HandName>
  )
}

/** A ref for the name in the head of a page, which its bar watches; nothing where no bar can. */
export const useBarName = () => useContext(HandName) ?? undefined

/** Whether the name in the head of the page has scrolled away under `bar`, once `watching`. */
function useNameAway(bar: RefObject<HTMLElement | null>, watching: boolean) {
  const name = useContext(WatchedName)
  const [away, setAway] = useState(false)
  useEffect(() => {
    const element = bar.current
    if (!watching || !name || !element) return
    const reach = element.offsetHeight
    const watch = new IntersectionObserver(
      ([entry]) => setAway(!entry!.isIntersecting && entry!.boundingClientRect.bottom <= reach + 1),
      { rootMargin: `-${reach + 1}px 0px 0px 0px` },
    )
    watch.observe(name)
    return () => watch.disconnect()
  }, [bar, name, watching])
  return watching && !!name && away
}

/** How the bar and the rows pinned under it move as it steps away and back: the bar's own slide (page-bar.css). */
const TUCK_MOTION: KeyframeAnimationOptions = { duration: 220, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" }
const slides = new WeakMap<HTMLElement, Animation>()

/**
 * Turns the bar's state and carries the rows pinned under it (marked `data-under-bar`) to their new line by sliding
 * them there. Their line, --hub-pinned (stream.css), changes at once; each row that it moved starts from where it was
 * drawn and slides home on the compositor, beside the bar. Animating `top` instead laid the whole page out in every
 * frame of the move and drew the pinned rows a frame behind the scroll, so they shook while the bar came and went.
 */
function turnBar(bar: HTMLElement, tucked: boolean) {
  if (bar.hasAttribute("data-tucked") === tucked) return
  const rows = Array.from(document.querySelectorAll<HTMLElement>("[data-under-bar]"))
  // Where each row is drawn now, a slide still under way included: the new slide picks up from there.
  const drawn = rows.map((row) => row.getBoundingClientRect().top)
  for (const row of rows) slides.get(row)?.cancel()
  bar.toggleAttribute("data-tucked", tucked)
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
  rows.forEach((row, index) => {
    const shift = drawn[index]! - row.getBoundingClientRect().top
    if (Math.abs(shift) < 1) return
    const slide = row.animate([{ transform: `translateY(${shift}px)` }, { transform: "translateY(0)" }], {
      ...TUCK_MOTION,
      composite: "add",
    })
    slides.set(row, slide)
  })
}

/**
 * The bar of a phone page that stands on its own instead of under the main tabs: the way back at the left, the page's
 * name in the middle and its menu at the right. `title` says what kind of page it is until the name in the page's head
 * has scrolled away, then `name` takes its place. Back leaves the page for the one the reader came from, past the tabs
 * they opened on it, or goes to `up` (the feed unless told) when the page was opened directly; `back` replaces that
 * where the way back is a place of the same page, such as a list a detail was opened from. A long page whose own rows
 * pin under the bar `tucks` it: the bar steps up out of the way while the reader scrolls down and comes back on the way
 * up, and the rows rise into its place (`turnBar`). Like the post page, this is a deliberate exception to Stream's top
 * bar, asked for by the owner: a phone opens a page of its own with a back button rather than a trail of places.
 */
export function PageBar({
  title,
  name,
  menu,
  up = "/",
  back,
  tucks = false,
}: {
  title: ReactNode
  /** Whose page it is, as its head names it. */
  name?: string
  menu?: ReactNode
  up?: string
  back?: () => void
  tucks?: boolean
}) {
  const { text } = useStreamLocale()
  const navigate = useNavigate()
  const wayOut = useWayOut()
  const bar = useRef<HTMLElement>(null)
  const named = useNameAway(bar, !!name)
  // A bar the keyboard is in stays, so what has the focus is seen.
  const [keyed, setKeyed] = useState(false)
  const tucked = useScrollTuck(tucks) && !keyed
  useLayoutEffect(() => {
    if (bar.current) turnBar(bar.current, tucked)
  }, [tucked])
  return (
    <header
      ref={bar}
      className="page-bar"
      onFocus={(event) => setKeyed(event.target.matches(":focus-visible"))}
      onBlur={() => setKeyed(false)}
    >
      <Tip label={text("Trở lại", "Back")}>
        <button
          type="button"
          className="page-bar-back"
          aria-label={text("Trở lại", "Back")}
          onClick={() => (back ?? wayOut() ?? (() => void navigate(up)))()}
        >
          <StreamIcon name="chevronLeft" size={24} />
        </button>
      </Tip>
      <strong key={named ? "name" : "kind"} className="page-bar-title" data-named={named || undefined}>
        {named ? name : title}
      </strong>
      <span className="page-bar-menu">{menu}</span>
    </header>
  )
}
