import { useCallback, useEffect, useRef, useState, type RefObject } from "react"
import type { MapPoint } from "@aov/ui/lib/battle-map"
import { CLOSE, dragOf, toolAfter, type DragTool } from "./camera-drag"
import {
  between,
  cameraOf,
  clampView,
  groundAt,
  homeView,
  viewWith,
  ZOOM,
  type Matrix,
  type ReliefView,
} from "./relief-view"

/** How long the camera takes to a new view, in milliseconds. */
const FLIGHT = 650
/** A press that moves less than this is a click, not a drag, in pixels. */
const STILL = 6
/** How long the word on zooming with the wheel stays, in milliseconds. */
const WORD = 1800

export interface ReliefCamera {
  /** Moves to a view, in a flight unless the reader asked for less motion. */
  fly: (change: Partial<ReliefView> | ((now: ReliefView) => Partial<ReliefView>)) => void
  home: () => void
  /** The view, or the one a flight is on its way to; null before the first drawing. */
  looks: () => ReliefView | null
  /** Whether the view is no longer the one the map opened with. */
  moved: boolean
  /** Whether the map is close enough that there is more of it to move to. */
  close: boolean
  /** Whether it can come no closer, or go no further. */
  nearest: boolean
  furthest: boolean
  /** What a drag does now. */
  drag: DragTool
  /** Chooses what a drag does once the map is closer. */
  pick: (tool: DragTool) => void
  /** Whether the reader has just turned the wheel over the map without the key that zooms. */
  asked: boolean
  /** Draws once more, after something else than the camera changed. */
  redraw: () => void
}

const lessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * The reader's camera over the relief map. It draws only when something changed: `onFrame` gets the matrix and the size
 * of the stage in pixels. One finger or the mouse turns the whole map; a closer one it turns or moves, as the reader has
 * chosen. Two fingers do both and zoom, and the wheel zooms only with Ctrl held, so it always scrolls the page. On a phone a finger that goes up or
 * down over the whole map scrolls the page too.
 */
export function useReliefCamera(
  stage: RefObject<HTMLElement | null>,
  onFrame: (matrix: Matrix, view: ReliefView, width: number, height: number) => void,
): ReliefCamera {
  const view = useRef<ReliefView | null>(null)
  const size = useRef({ width: 0, height: 0 })
  const flight = useRef<{ from: ReliefView; to: ReliefView; start: number } | null>(null)
  const frame = useRef(0)
  const listener = useRef(onFrame)
  const tool = useRef<{ tool: DragTool; picked: boolean }>({ tool: "move", picked: false })
  const [state, setState] = useState<Pick<ReliefCamera, "moved" | "close" | "nearest" | "furthest" | "drag">>({
    moved: false,
    close: false,
    nearest: false,
    furthest: true,
    drag: "turn",
  })
  const [asked, setAsked] = useState(false)
  useEffect(() => {
    listener.current = onFrame
  })

  const aspect = () => size.current.width / Math.max(1, size.current.height)

  const redraw = useCallback(() => {
    if (frame.current) return
    const draw = (now: number) => {
      frame.current = 0
      const going = flight.current
      if (going) {
        const share = Math.min(1, (now - going.start) / FLIGHT)
        view.current = between(going.from, going.to, share)
        if (share >= 1) flight.current = null
      }
      const shown = view.current
      if (!shown || !size.current.width) return
      const { width, height } = size.current
      listener.current(cameraOf(shown, width / height), shown, width, height)
      const home = homeView(width / height)
      const moved = Math.abs(shown.zoom - 1) > 0.02 || Math.abs(shown.turn) > 1 || Math.abs(shown.tilt - home.tilt) > 1
      const next = {
        moved,
        close: shown.zoom > CLOSE,
        nearest: shown.zoom > ZOOM.max - 0.01,
        furthest: shown.zoom < ZOOM.min + 0.01,
        drag: dragOf({ zoom: shown.zoom, tool: tool.current.tool, other: false }),
      }
      setState((was) =>
        (Object.keys(next) as (keyof typeof next)[]).every((key) => was[key] === next[key]) ? was : next,
      )
      if (flight.current) redraw()
    }
    frame.current = requestAnimationFrame(draw)
  }, [])

  const fly = useCallback<ReliefCamera["fly"]>(
    (change) => {
      const from = view.current
      if (!from) return
      // A second step before the first has landed starts from where the first was going.
      const base = flight.current?.to ?? from
      const to = clampView({ ...base, ...(typeof change === "function" ? change(base) : change) })
      if (lessMotion()) view.current = to
      else flight.current = { from, to, start: performance.now() }
      redraw()
    },
    [redraw],
  )
  const home = useCallback(() => fly(homeView(aspect())), [fly])
  const pick = useCallback(
    (chosen: DragTool) => {
      tool.current = { tool: chosen, picked: true }
      redraw()
    },
    [redraw],
  )
  const looks = useCallback(() => flight.current?.to ?? view.current ?? null, [])

  useEffect(() => {
    const element = stage.current
    if (!element) return
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = element
      if (!width || !height || (width === size.current.width && height === size.current.height)) return
      const first = !view.current
      const wasHome = !first && Math.abs(view.current!.tilt - homeView(aspect()).tilt) < 1
      size.current = { width, height }
      const opening = homeView(width / height)
      if (first) {
        view.current = opening
        if (!lessMotion()) {
          view.current = { ...opening, turn: -26, tilt: opening.tilt + 14 }
          flight.current = { from: view.current, to: opening, start: performance.now() + 120 }
        }
      } else if (wasHome) view.current = { ...view.current!, tilt: opening.tilt }
      redraw()
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame.current)
      frame.current = 0
    }
  }, [stage, redraw])

  useEffect(() => {
    const element = stage.current
    if (!element) return
    const fingers = new Map<number, { x: number; y: number }>()
    let grabbed: MapPoint | null = null
    let travelled = 0
    let dragging = false
    // Set by the drag that just ended, so the click the browser sends after it does nothing.
    let dragged = false

    const place = (event: { clientX: number; clientY: number }) => {
      const box = element.getBoundingClientRect()
      return { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height }
    }
    const middle = () => {
      const all = [...fingers.values()]
      return {
        x: all.reduce((sum, at) => sum + at.x, 0) / all.length,
        y: all.reduce((sum, at) => sum + at.y, 0) / all.length,
      }
    }
    /** Between two fingers: how far apart they are and which way the line between them runs, in pixels. */
    const pair = () => {
      const [a, b] = [...fingers.values()]
      const dx = (b!.x - a!.x) * size.current.width
      const dy = (b!.y - a!.y) * size.current.height
      return { apart: Math.hypot(dx, dy), turn: (Math.atan2(dy, dx) * 180) / Math.PI }
    }
    const grab = () => {
      grabbed = view.current && groundAt(cameraOf(view.current, aspect()), middle())
    }

    const down = (event: PointerEvent) => {
      if (event.button > 2 || !(event.target as Element).closest("[data-map-ground], [data-map-place]")) return
      if (!fingers.size) travelled = 0
      dragged = false
      fingers.set(event.pointerId, place(event))
      flight.current = null
      grab()
    }
    const move = (event: PointerEvent) => {
      const before = fingers.get(event.pointerId)
      if (!before || !view.current) return
      const at = place(event)
      const dx = (at.x - before.x) * size.current.width
      const dy = (at.y - before.y) * size.current.height
      travelled += Math.abs(dx) + Math.abs(dy)
      if (!dragging && travelled < STILL) return
      if (!dragging) {
        dragging = true
        element.dataset.dragging = ""
        for (const id of fingers.keys()) element.setPointerCapture(id)
      }
      const now = view.current
      if (fingers.size >= 2) {
        const was = pair()
        fingers.set(event.pointerId, at)
        const is = pair()
        const turned = ((is.turn - was.turn + 540) % 360) - 180
        const next = clampView({
          ...now,
          zoom: (now.zoom * is.apart) / Math.max(1, was.apart),
          turn: now.turn + turned,
        })
        view.current = grabbed && next.zoom > CLOSE ? viewWith(next, grabbed, middle(), aspect()) : next
      } else {
        fingers.set(event.pointerId, at)
        const touch = event.pointerType === "touch"
        const other = event.buttons === 2 || event.shiftKey
        if (dragOf({ zoom: now.zoom, tool: tool.current.tool, other }) === "turn") {
          tool.current.tool = toolAfter({ ...tool.current, zoom: now.zoom, touch })
          // A finger going up or down over the whole map scrolls the page, so it does not tilt the map as well.
          const tilt = touch && now.zoom <= CLOSE ? now.tilt : now.tilt + dy * 0.22
          view.current = clampView({ ...now, turn: now.turn - dx * 0.35, tilt })
        } else if (grabbed) view.current = viewWith(now, grabbed, at, aspect())
      }
      redraw()
    }
    const up = (event: PointerEvent) => {
      if (!fingers.delete(event.pointerId)) return
      if (fingers.size) return grab()
      delete element.dataset.dragging
      dragged = dragging
      dragging = false
    }
    const click = (event: MouseEvent) => {
      if (dragged) event.stopPropagation()
      dragged = false
    }
    let told = false
    let word = 0
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) {
        // Over the whole map the page is what most readers mean to scroll, so it is said once there.
        if (told && (view.current?.zoom ?? 1) <= CLOSE) return
        told = true
        setAsked(true)
        window.clearTimeout(word)
        word = window.setTimeout(() => setAsked(false), WORD)
        return
      }
      setAsked(false)
      event.preventDefault()
      const now = view.current
      if (!now) return
      flight.current = null
      const at = place(event)
      const under = groundAt(cameraOf(now, aspect()), at)
      const next = clampView({ ...now, zoom: now.zoom * Math.exp(-event.deltaY * (event.deltaMode ? 0.05 : 0.0022)) })
      view.current = under && next.zoom > CLOSE ? viewWith(next, under, at, aspect()) : next
      redraw()
    }
    const twice = (event: MouseEvent) => {
      const now = view.current
      if (!now || !(event.target as Element).closest("[data-map-ground]")) return
      const under = groundAt(cameraOf(now, aspect()), place(event))
      if (under) fly({ x: under.x, y: under.y, zoom: now.zoom * 1.9 })
    }
    const menu = (event: Event) => event.preventDefault()

    element.addEventListener("pointerdown", down)
    element.addEventListener("pointermove", move)
    element.addEventListener("pointerup", up)
    element.addEventListener("pointercancel", up)
    element.addEventListener("click", click, { capture: true })
    element.addEventListener("wheel", wheel, { passive: false })
    element.addEventListener("dblclick", twice)
    element.addEventListener("contextmenu", menu)
    return () => {
      window.clearTimeout(word)
      element.removeEventListener("pointerdown", down)
      element.removeEventListener("pointermove", move)
      element.removeEventListener("pointerup", up)
      element.removeEventListener("pointercancel", up)
      element.removeEventListener("click", click, { capture: true })
      element.removeEventListener("wheel", wheel)
      element.removeEventListener("dblclick", twice)
      element.removeEventListener("contextmenu", menu)
    }
  }, [stage, redraw, fly])

  return { fly, home, looks, redraw, pick, asked, ...state }
}
