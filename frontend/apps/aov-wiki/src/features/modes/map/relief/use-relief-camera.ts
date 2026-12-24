import { useCallback, useEffect, useRef, useState, type RefObject } from "react"
import { CLOSE, dragOf, type DragTool } from "./camera-drag"
import { watchHands, type Word } from "./camera-gestures"
import { between, cameraOf, clampView, homeView, ZOOM, type Matrix, type ReliefView } from "./relief-view"

/** How long the camera takes to a new view, in milliseconds. */
const FLIGHT = 650
/** How long a word to the reader stays, in milliseconds. */
const WORD = 2200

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
  /** What a drag does now, with the keys and the fingers that are down. */
  drag: DragTool
  /** Chooses what a drag does once the map is closer. */
  pick: (tool: DragTool) => void
  /** What the reader has just tried to do in a way the map does not answer to. */
  word: Word | null
  /** Draws once more, after something else than the camera changed. */
  redraw: () => void
}

const lessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * The reader's camera over the relief map. It draws only when something changed: `onFrame` gets the matrix and the size
 * of the stage in pixels. What the mouse, the keys and the fingers do is in camera-gestures.ts.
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
  const tool = useRef<DragTool>("move")
  const held = useRef(false)
  const [state, setState] = useState<Pick<ReliefCamera, "moved" | "close" | "nearest" | "furthest" | "drag">>({
    moved: false,
    close: false,
    nearest: false,
    furthest: true,
    drag: "turn",
  })
  const [word, setWord] = useState<Word | null>(null)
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
        drag: dragOf({ zoom: shown.zoom, tool: tool.current, held: held.current }),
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
  const home = useCallback(() => fly(({ below }) => ({ ...homeView(aspect()), below })), [fly])
  const pick = useCallback(
    (chosen: DragTool) => {
      tool.current = chosen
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
    let timer = 0
    const letGo = watchHands(element, {
      now: () => view.current,
      show: (next) => {
        flight.current = null
        view.current = next
        redraw()
      },
      stop: () => {
        flight.current = null
      },
      closer: (times, place) => fly((now) => ({ ...place, zoom: now.zoom * times })),
      tool: () => tool.current,
      hold: (next) => {
        if (held.current === next) return
        held.current = next
        redraw()
      },
      say: (next) => {
        setWord(next)
        window.clearTimeout(timer)
        timer = window.setTimeout(() => setWord(null), WORD)
      },
    })
    return () => {
      window.clearTimeout(timer)
      letGo()
    }
  }, [stage, redraw, fly])

  return { fly, home, looks, redraw, pick, word, ...state }
}
