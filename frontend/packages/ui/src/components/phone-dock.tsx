import { useLayoutEffect, useRef, type MouseEvent, type ReactNode } from "react"
import { useScrollTuck } from "../hooks/use-scroll-tuck"
import { standsAt } from "../lib/page-trail"
import "./phone-dock.css"

/**
 * A tap on the place of the bar that is lit, whose first page is `to`. On that very page it takes the page back to the
 * top, as a phone's own tab bars do; anywhere else in the place (a page under it, another tab, a filter) the link opens
 * the place's first page as any link does.
 */
export function tapLitPlace(event: MouseEvent, page: { pathname: string; search: string; hash: string }, to: string) {
  if (!standsAt(page, to)) return
  event.preventDefault()
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" })
}

/**
 * The bar of a phone at the bottom of the screen, under the thumb: the main places of an app and its search. It steps
 * out of the way while the reader scrolls down or types, and comes back on the way up. The room it takes is written
 * on the page as `--phone-dock` (0px while it is away), so buttons that float over the page sit above it, and a block
 * after the page keeps the end of the page clear of it. Each app draws the bar and its buttons with `className`.
 */
export function PhoneDock({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const tucked = useScrollTuck()
  const bar = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const root = document.documentElement
    const element = bar.current
    if (!element) return
    const write = () => root.style.setProperty("--phone-dock", tucked ? "0px" : `${element.offsetHeight}px`)
    write()
    const observer = new ResizeObserver(write)
    observer.observe(element)
    return () => {
      observer.disconnect()
      root.style.removeProperty("--phone-dock")
    }
  }, [tucked])
  return (
    <>
      <div className="phone-dock-room" aria-hidden="true" />
      <nav
        ref={bar}
        aria-label={label}
        className={className ? `phone-dock ${className}` : "phone-dock"}
        data-tucked={tucked || undefined}
      >
        {children}
      </nav>
    </>
  )
}
