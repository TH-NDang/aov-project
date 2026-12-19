import { useEffect, useRef } from "react"
import "./wiki-page-scrollbar.css"

/** The shortest the handle gets, so a very long page still leaves something to take hold of. */
const SHORTEST = 36
/** How long the bar stays after the page stops moving, on screens without a pointer that hovers. */
const LINGER = 900

/** iPhones and iPads keep their own indicator: Safari there does not let a page hide the one of the window. */
function keepsOwnIndicator() {
  const { platform, maxTouchPoints } = navigator
  return /iP(hone|ad|od)/.test(platform) || (platform === "MacIntel" && maxTouchPoints > 1)
}

/**
 * The page's scrollbar, drawn from under the header to the bottom of the screen: the browser's own one runs the whole
 * height of the window, behind the header. The window still scrolls as before (wheel, keys, touch, finds, the places
 * kept for going back), so this only shows where the reader is and lets the handle be dragged or the track clicked.
 * Screen readers skip it, as they skip the browser's own. Where the browser's bar cannot be hidden, or the reader asked
 * for the system's colours, the browser's own one stays.
 */
export function WikiPageScrollbar() {
  const trackRef = useRef<HTMLDivElement>(null)
  const thumbRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const track = trackRef.current
    const thumb = thumbRef.current
    if (!track || !thumb) return
    if (keepsOwnIndicator() || matchMedia("(forced-colors: active)").matches) return
    const root = document.documentElement
    const page = document.scrollingElement ?? root
    root.dataset.ownScrollbar = ""
    track.hidden = false

    let frame = 0
    let linger = 0
    // The handle's length, how far it travels, and how far the page scrolls.
    let length = 0
    let travel = 0
    let reach = 0

    const draw = () => {
      frame = 0
      const room = track.clientHeight
      reach = Math.max(0, page.scrollHeight - window.innerHeight)
      // A page that fits under the header has nothing to show.
      const fits = reach < 1 || room < SHORTEST
      track.toggleAttribute("data-fits", fits)
      if (fits) return
      // Under the header the reader sees `room` of the page out of `room + reach`.
      length = Math.max(SHORTEST, Math.round((room * room) / (room + reach)))
      travel = room - length
      const at = Math.min(1, Math.max(0, window.scrollY / reach))
      thumb.style.height = `${length}px`
      thumb.style.transform = `translateY(${Math.round(at * travel)}px)`
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(draw)
    }
    const moved = () => {
      schedule()
      track.dataset.moving = ""
      window.clearTimeout(linger)
      linger = window.setTimeout(() => delete track.dataset.moving, LINGER)
    }

    // Dragging the handle moves the page by the same share of its length.
    const grab = (event: PointerEvent) => {
      if (event.button !== 0 || travel <= 0) return
      event.preventDefault()
      event.stopPropagation()
      const fromY = event.clientY
      const fromTop = window.scrollY
      const perPixel = reach / travel
      thumb.setPointerCapture(event.pointerId)
      track.dataset.dragging = ""
      root.dataset.scrollbarDrag = ""
      const follow = (move: PointerEvent) => {
        window.scrollTo({ top: fromTop + (move.clientY - fromY) * perPixel, behavior: "instant" })
      }
      const release = () => {
        delete track.dataset.dragging
        delete root.dataset.scrollbarDrag
        thumb.removeEventListener("pointermove", follow)
        thumb.removeEventListener("pointerup", release)
        thumb.removeEventListener("pointercancel", release)
      }
      thumb.addEventListener("pointermove", follow)
      thumb.addEventListener("pointerup", release)
      thumb.addEventListener("pointercancel", release)
    }
    // A click on the track above or below the handle turns one screen that way, as the browser's own bar does.
    const turn = (event: PointerEvent) => {
      if (event.button !== 0 || event.target !== track) return
      event.preventDefault()
      const handle = thumb.getBoundingClientRect()
      const way = event.clientY < handle.top ? -1 : 1
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches
      window.scrollBy({ top: way * Math.max(40, track.clientHeight - 40), behavior: still ? "instant" : "smooth" })
    }

    const watch = new ResizeObserver(schedule)
    watch.observe(document.body)
    watch.observe(track)
    window.addEventListener("scroll", moved, { passive: true })
    window.addEventListener("resize", schedule)
    thumb.addEventListener("pointerdown", grab)
    track.addEventListener("pointerdown", turn)
    draw()
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(linger)
      watch.disconnect()
      window.removeEventListener("scroll", moved)
      window.removeEventListener("resize", schedule)
      thumb.removeEventListener("pointerdown", grab)
      track.removeEventListener("pointerdown", turn)
      delete root.dataset.ownScrollbar
      delete root.dataset.scrollbarDrag
      track.hidden = true
    }
  }, [])

  return (
    <div ref={trackRef} className="wiki-page-scrollbar" data-under-header aria-hidden="true" hidden>
      <div ref={thumbRef} className="wiki-page-scrollbar-thumb" />
    </div>
  )
}
