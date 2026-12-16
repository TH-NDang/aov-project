import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from "react"
import { useNavigate } from "react-router"
import { hasPageBefore } from "../lib/page-history"
import { StreamIcon } from "./stream-icon"
import { useStreamLocale } from "./stream-locale"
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

/**
 * The bar of a phone page that stands on its own instead of under the main tabs: the way back at the left, the page's
 * name in the middle and its menu at the right. `title` says what kind of page it is until the name in the page's head
 * has scrolled away, then `name` takes its place. Back returns where the reader came from, or to `up` (the feed unless
 * told) when the page was opened directly; `back` replaces that where the way back is a place of the same page, such as
 * a list a detail was opened from. Like the post page, this is a deliberate exception to Stream's top bar, asked for
 * by the owner: a phone opens a page of its own with a back button rather than a trail of places.
 */
export function PageBar({
  title,
  name,
  menu,
  up = "/",
  back,
}: {
  title: ReactNode
  /** Whose page it is, as its head names it. */
  name?: string
  menu?: ReactNode
  up?: string
  back?: () => void
}) {
  const { text } = useStreamLocale()
  const navigate = useNavigate()
  const bar = useRef<HTMLElement>(null)
  const named = useNameAway(bar, !!name)
  return (
    <header ref={bar} className="page-bar">
      <button
        type="button"
        className="page-bar-back"
        aria-label={text("Trở lại", "Back")}
        title={text("Trở lại", "Back")}
        onClick={() => (back ? back() : hasPageBefore() ? navigate(-1) : navigate(up))}
      >
        <StreamIcon name="chevronLeft" size={24} />
      </button>
      <strong key={named ? "name" : "kind"} className="page-bar-title" data-named={named || undefined}>
        {named ? name : title}
      </strong>
      <span className="page-bar-menu">{menu}</span>
    </header>
  )
}
