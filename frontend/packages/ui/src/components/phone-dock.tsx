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
 * on the page as `--phone-dock-space`, so buttons that float over the page sit above it, and a block after the page
 * keeps the end of the page clear of it; that room stays the same while the bar comes and goes. While the bar is away
 * the page's root carries `data-phone-dock-tucked`, and the parts that ride on the bar follow it from rules matched on
 * that mark (phone-dock.css). The turn never writes a custom property on the root: every element of the page inherits
 * it, so the browser restyled the whole page at each turn, a stall of a tenth of a second and more on a long list on
 * a phone. An app that leaves the bar out (a video that takes the whole screen) has neither. Each app draws the bar and
 * its buttons with `className`.
 */
export function PhoneDock({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const tucked = useScrollTuck()
  const bar = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const root = document.documentElement
    const element = bar.current
    if (!element) return
    // Only when the bar's own height changes (the home indicator, a font size): never as it comes and goes.
    const write = () => {
      const room = `${element.offsetHeight}px`
      if (root.style.getPropertyValue("--phone-dock-space") !== room) root.style.setProperty("--phone-dock-space", room)
    }
    write()
    const observer = new ResizeObserver(write)
    observer.observe(element)
    return () => {
      observer.disconnect()
      root.style.removeProperty("--phone-dock-space")
    }
  }, [])
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-phone-dock-tucked", tucked)
  }, [tucked])
  useLayoutEffect(() => () => document.documentElement.removeAttribute("data-phone-dock-tucked"), [])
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
