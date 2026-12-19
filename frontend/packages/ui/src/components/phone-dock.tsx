import { useLayoutEffect, useRef, type ReactNode } from "react"
import { useScrollTuck } from "../hooks/use-scroll-tuck"
import "./phone-dock.css"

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
