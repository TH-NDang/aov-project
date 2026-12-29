import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from "react"
import { pastTop, scrollBoxOf } from "@aov/ui/lib/content-top"
import "./swipe-panes.css"

/** How long the row rests before a browser without `scrollend` counts the swipe as over. */
const REST = 140

/** The pace of the slide to a chosen pane: how long, in milliseconds, the way still to go takes to shrink to a third. */
const PACE = 70

/** How far a finger moves along the tabs before it runs through the panes instead of pressing one. */
const RUN = 6

/**
 * What a phone reads one at a time, side by side, such as a hero's abilities under their tabs: a swipe anywhere on the
 * one being read brings the next, and the tabs' marker follows the finger. The row is only as tall as what is on
 * screen, growing or shrinking between two panes as they pass, so a short one never leaves a hole under it.
 *
 * With `fromTop`, a reader who swipes on from the middle of a long pane sees the next one from its start: it comes in with
 * its top at the top of the screen, and the page takes up that place once it stands still, so nothing jumps.
 *
 * With `tabs`, a finger that runs along them goes through the panes as fast as it passes their tabs, both ways.
 */
export function SwipePanes({
  panes,
  chosen,
  marker,
  tabs,
  fromTop = false,
  onChoose,
}: {
  panes: readonly ReactNode[]
  chosen: number
  /** The line under the tabs, told where the row stands in `--wiki-swipe-at`: 0 for the first pane, 1 for the next. */
  marker: RefObject<HTMLElement | null>
  /** The row of the tabs, each an equal share of it, when a finger may run along it. It takes `touch-action: pan-y`. */
  tabs?: RefObject<HTMLElement | null>
  fromTop?: boolean
  onChoose: (at: number) => void
}) {
  const row = useRef<HTMLDivElement>(null)
  const choose = useRef({ chosen, onChoose })
  useEffect(() => {
    choose.current = { chosen, onChoose }
  })
  /** Slides to a pane. A new choice on the way turns the slide around from where it is. */
  const go = useRef<(at: number) => void>(undefined)

  useLayoutEffect(() => {
    const box = row.current
    if (!box) return
    const items = [...box.children] as HTMLElement[]
    // Kept from the observer, so following a finger never measures the page.
    let width = box.clientWidth
    const heights = items.map((item) => item.offsetHeight)
    // The pane that stands at the row's top, and how far down the others stand while a swipe goes on.
    let home = choose.current.chosen
    let lower: number | null = null
    /** How far under the row's top a pane ends. */
    const endOf = (at: number) => heights[at]! + (at === home ? 0 : (lower ?? 0))
    // The slide's goal and where it is; a row that snaps would not stand between two panes, so it only snaps at rest.
    let slide: { to: number; left: number; height: number; time: number; frame: number } | null = null
    const draw = () => {
      if (!width) return
      const at = Math.min(Math.max(box.scrollLeft / width, 0), items.length - 1)
      const from = Math.floor(at)
      const low = endOf(from)
      const high = endOf(Math.min(from + 1, items.length - 1))
      // A slide goes straight to the height of its goal, whatever the panes it passes measure.
      box.style.height = `${Math.round(slide ? slide.height : low + (high - low) * (at - from))}px`
      marker.current?.style.setProperty("--wiki-swipe-at", String(at))
      box.style.setProperty("--wiki-swipe-at", String(at))
    }
    /** A swipe or a slide begins: the panes that may come in start where the reader is, not above the screen. */
    const begin = () => {
      if (lower !== null) return
      lower = fromTop ? Math.round(Math.max(pastTop(box), 0)) : 0
      if (lower) items.forEach((item, at) => (item.style.translate = at === home ? "" : `0 ${lower}px`))
    }
    /** The row stands still at a pane: it goes up to the row's top and the page with it, so it stays where it is seen. */
    const stand = (at: number) => {
      const page = scrollBoxOf(box)
      const top = page.scrollTop - (at === home ? 0 : (lower ?? 0))
      const moves = !!lower
      if (moves) for (const item of items) item.style.translate = ""
      home = at
      lower = null
      draw()
      if (moves) page.scrollTo({ top, behavior: "instant" })
    }
    const land = () => {
      if (!slide) return
      window.cancelAnimationFrame(slide.frame)
      const { to } = slide
      box.scrollLeft = to * width
      box.style.scrollSnapType = ""
      slide = null
      stand(to)
    }
    const step = (time: number) => {
      if (!slide) return
      const way = slide.to * width - slide.left
      if (Math.abs(way) < 1) return land()
      const share = 1 - Math.exp(-Math.max(time - slide.time, 0) / PACE)
      slide.left += way * share
      slide.height += (endOf(slide.to) - slide.height) * share
      slide.time = time
      box.scrollLeft = slide.left
      draw()
      slide.frame = window.requestAnimationFrame(step)
    }
    go.current = (at) => {
      if (slide) {
        slide.to = at
        return
      }
      if (!width || Math.round(box.scrollLeft / width) === at) return
      begin()
      slide = { to: at, left: box.scrollLeft, height: box.offsetHeight, time: performance.now(), frame: 0 }
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return land()
      box.style.scrollSnapType = "none"
      slide.frame = window.requestAnimationFrame(step)
    }
    const settle = () => {
      if (slide) return
      // While the phone turns, the row still stands where the old width left it; the observer puts it right.
      if (!width || box.clientWidth !== width) return
      const at = Math.round(box.scrollLeft / width)
      stand(at)
      if (at !== choose.current.chosen) choose.current.onChoose(at)
    }
    box.scrollLeft = choose.current.chosen * width
    draw()
    const sizes = new ResizeObserver((entries) => {
      for (const { target, borderBoxSize } of entries) {
        if (target !== box) heights[items.indexOf(target as HTMLElement)] = borderBoxSize[0]!.blockSize
        // Turning the phone keeps the pane being read on screen.
        else if (box.clientWidth !== width) {
          land()
          stand(choose.current.chosen)
          width = box.clientWidth
          box.scrollTo({ left: choose.current.chosen * width, behavior: "instant" })
        }
      }
      draw()
    })
    for (const target of [box, ...items]) sizes.observe(target)
    const ends = "onscrollend" in window
    let rest: number | undefined
    const follow = () => {
      // The row also scrolls when it is put back in its place, such as after the phone turned.
      if (!slide && box.scrollLeft !== home * width) begin()
      draw()
      if (ends) return
      window.clearTimeout(rest)
      rest = window.setTimeout(settle, REST)
    }
    box.addEventListener("scroll", follow, { passive: true })
    if (ends) box.addEventListener("scrollend", settle)
    // A finger on the panes takes over from the slide.
    box.addEventListener("pointerdown", land)
    return () => {
      land()
      window.clearTimeout(rest)
      sizes.disconnect()
      box.removeEventListener("scroll", follow)
      box.removeEventListener("scrollend", settle)
      box.removeEventListener("pointerdown", land)
    }
  }, [marker, panes.length, fromTop])

  // A tab or something else on the page chose another pane: the row goes to it. After a swipe it is already there.
  useEffect(() => go.current?.(chosen), [chosen])

  useEffect(() => {
    const strip = tabs?.current
    if (!strip) return
    let from: { x: number; y: number; runs: boolean } | null = null
    const down = (event: PointerEvent) => {
      if (event.isPrimary && event.button === 0) from = { x: event.clientX, y: event.clientY, runs: false }
    }
    const move = (event: PointerEvent) => {
      if (!from || !event.isPrimary) return
      const along = Math.abs(event.clientX - from.x)
      if (!from.runs && (along < RUN || along < Math.abs(event.clientY - from.y))) return
      if (!from.runs) {
        from.runs = true
        // The press that began on a tab ends on the row, so it does not choose that tab again.
        strip.setPointerCapture(event.pointerId)
      }
      const { left, width } = strip.getBoundingClientRect()
      const at = Math.floor(((event.clientX - left) / width) * panes.length)
      const next = Math.min(Math.max(at, 0), panes.length - 1)
      if (next !== choose.current.chosen) choose.current.onChoose(next)
    }
    const up = () => {
      from = null
    }
    // A mouse would drag the picture away instead.
    const stay = (event: Event) => event.preventDefault()
    strip.addEventListener("pointerdown", down)
    strip.addEventListener("pointermove", move)
    strip.addEventListener("pointerup", up)
    strip.addEventListener("pointercancel", up)
    strip.addEventListener("dragstart", stay)
    return () => {
      strip.removeEventListener("pointerdown", down)
      strip.removeEventListener("pointermove", move)
      strip.removeEventListener("pointerup", up)
      strip.removeEventListener("pointercancel", up)
      strip.removeEventListener("dragstart", stay)
    }
  }, [tabs, panes.length])

  return (
    <div className="wiki-swipe" ref={row}>
      {panes.map((pane, at) => (
        <div
          key={at}
          className="wiki-swipe-pane"
          inert={at !== chosen}
          style={{ "--wiki-swipe-pane": at } as CSSProperties}
        >
          {pane}
        </div>
      ))}
    </div>
  )
}
