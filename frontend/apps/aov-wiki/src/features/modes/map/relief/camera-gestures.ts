// The reader's hands on the relief map, on a computer and on a phone, as on the maps people know. The mouse or one
// finger moves the closer map and turns the whole one. Ctrl, Shift or the right button turns it at any time, Ctrl with
// the wheel zooms, two fingers zoom, turn and tilt. No React.

import type { MapPoint } from "@aov/ui/lib/battle-map"
import {
  apart,
  CLOSE,
  dragOf,
  halfway,
  isTwist,
  pairMeans,
  twistOf,
  type DragTool,
  type Pair,
  type PairMeans,
} from "./camera-drag"
import { cameraOf, clampView, groundAt, viewWith, type ReliefView, type ScreenPoint } from "./relief-view"

/** What the map says once to a reader whose hands ask for something else: how to zoom, and how to turn it closer. */
export type Word = "zoom" | "turn" | "twist"

/** The camera, as far as the hands need it. */
export interface CameraHold {
  /** The view now, or null before the first drawing. */
  now: () => ReliefView | null
  /** Shows a view at once; a flight on its way ends. */
  show: (view: ReliefView) => void
  /** Ends a flight where it is. */
  stop: () => void
  /** Flies to so many times the zoom, to a place of the map when there is one. */
  closer: (times: number, place?: MapPoint | null) => void
  tool: () => DragTool
  /** Whether a key, the right button or a second finger turns the map now, whatever the tool. */
  hold: (held: boolean) => void
  say: (word: Word | null) => void
}

/** A press that moves less than this is a click, not a drag, in pixels. */
const STILL = 6
/** How close two taps are to make a double one, in milliseconds and in pixels; a tap of two fingers is as short. */
const TAP = { time: 300, off: 32 }
/** How much closer a double tap comes, and how much further a tap of two fingers goes. */
const STEP = 1.9
/** What a pixel is worth: degrees of turning and tilting, and the share of a zoom. */
const PIXEL = { turn: 0.35, tilt: 0.22, tiltByTwo: 0.35, slide: 0.008, wheel: 0.0022, pinch: 0.01 }

const turning = (event: MouseEvent | KeyboardEvent) => event.ctrlKey || event.metaKey || event.shiftKey

/** Follows the hands over the board until the returned function is called. */
export function watchHands(element: HTMLElement, camera: CameraHold): () => void {
  const fingers = new Map<number, ScreenPoint>()
  let grabbed: MapPoint | null = null
  let travelled = 0
  let dragging = false
  // Set by the drag that just ended, so the click the browser sends after it does nothing.
  let dragged = false
  let doing: DragTool | null = null
  let couple: { from: Pair; means: PairMeans | null; twisting: boolean; since: number } | null = null
  let lastTap: (ScreenPoint & { time: number }) | null = null
  // The second of two quick taps, still on the glass: going up or down it zooms, with one hand.
  let slide: { at: ScreenPoint; under: MapPoint | null } | null = null
  let byTouch = false
  let keys = false
  let rightButton = false
  // Whether the last click opened something, which leaves nothing for a second one to do.
  let opened = false
  const told = new Set<Word>()

  /** Where on the board, in pixels. */
  const place = (event: { clientX: number; clientY: number }): ScreenPoint => {
    const box = element.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }
  const aspect = () => element.clientWidth / Math.max(1, element.clientHeight)
  const share = ({ x, y }: ScreenPoint) => ({ x: x / element.clientWidth, y: y / element.clientHeight })
  const under = (view: ReliefView, at: ScreenPoint) => groundAt(cameraOf(view, aspect()), share(at))
  /** A view with a place of the map kept under a point; the whole map stays in the middle. */
  const holding = (view: ReliefView, held: MapPoint | null, at: ScreenPoint) =>
    held && view.zoom > CLOSE ? viewWith(view, held, share(at), aspect()) : view
  const pair = () => [...fingers.values()].slice(0, 2) as unknown as Pair
  const grab = () => {
    const now = camera.now()
    const at = fingers.size > 1 ? halfway(pair()) : [...fingers.values()][0]
    grabbed = now && at ? under(now, at) : null
  }
  const light = () => camera.hold(keys || rightButton || fingers.size > 1)
  const sayOnce = (word: Word) => {
    if (told.has(word)) return
    told.add(word)
    camera.say(word)
  }
  const onMap = (event: Event, what = "[data-map-ground], [data-map-place]") =>
    !!(event.target as Element).closest(what)

  const down = (event: PointerEvent) => {
    if (event.button > 2 || !onMap(event)) return
    // What is dragged by itself leaves the map where it is.
    if ((event.target as Element).closest("[data-holds]")) return
    byTouch = event.pointerType === "touch"
    if (!fingers.size) travelled = 0
    dragged = false
    const at = place(event)
    fingers.set(event.pointerId, at)
    camera.stop()
    const now = camera.now()
    const again =
      lastTap && event.timeStamp - lastTap.time < TAP.time && Math.hypot(at.x - lastTap.x, at.y - lastTap.y) < TAP.off
    slide = byTouch && again && now && fingers.size === 1 ? { at, under: under(now, at) } : null
    lastTap = null
    couple = fingers.size > 1 ? { from: pair(), means: null, twisting: false, since: event.timeStamp } : null
    doing = null
    rightButton = event.button === 2
    light()
    grab()
  }

  const byTwo = (now: ReliefView, was: Pair, is: Pair) => {
    if (!couple) return now
    couple.means ??= pairMeans(couple.from, is)
    if (!couple.means) return now
    if (couple.means === "tilt")
      return clampView({ ...now, tilt: now.tilt + (halfway(is).y - halfway(was).y) * PIXEL.tiltByTwo })
    couple.twisting ||= isTwist(couple.from, is)
    if (couple.twisting) told.add("twist")
    const zoom = (now.zoom * apart(is)) / Math.max(1, apart(was))
    const turn = now.turn + (couple.twisting ? twistOf(was, is) : 0)
    return holding(clampView({ ...now, zoom, turn }), grabbed, halfway(is))
  }
  const byOne = (event: PointerEvent, now: ReliefView, before: ScreenPoint, at: ScreenPoint) => {
    const [dx, dy] = [at.x - before.x, at.y - before.y]
    if (slide) return holding(clampView({ ...now, zoom: now.zoom * Math.exp(dy * PIXEL.slide) }), slide.under, slide.at)
    const held = turning(event) || rightButton
    const does = dragOf({ zoom: now.zoom, tool: camera.tool(), held })
    // A key pressed or let go on the way changes what the drag does from here on.
    if (doing && doing !== does) grab()
    doing = does
    if (does === "move") {
      sayOnce(byTouch ? "twist" : "turn")
      return holding(now, grabbed, at)
    }
    if (held) told.add("turn")
    // A finger going up or down over the whole map scrolls the page, so it does not tilt the map as well.
    const tilt = byTouch && now.zoom <= CLOSE ? now.tilt : now.tilt + dy * PIXEL.tilt
    return clampView({ ...now, turn: now.turn - dx * PIXEL.turn, tilt })
  }
  const move = (event: PointerEvent) => {
    if (!fingers.size && keys !== turning(event)) {
      keys = !keys
      light()
    }
    const before = fingers.get(event.pointerId)
    const now = camera.now()
    if (!before || !now) return
    const at = place(event)
    travelled += Math.abs(at.x - before.x) + Math.abs(at.y - before.y)
    if (!dragging && travelled < STILL) return
    if (!dragging) {
      dragging = true
      element.dataset.dragging = ""
      for (const id of fingers.keys()) element.setPointerCapture(id)
    }
    const was = couple && pair()
    fingers.set(event.pointerId, at)
    camera.show(was ? byTwo(now, was, pair()) : byOne(event, now, before, at))
  }

  const up = (event: PointerEvent) => {
    const at = fingers.get(event.pointerId)
    if (!at || !fingers.delete(event.pointerId)) return
    if (couple) {
      const short = event.type === "pointerup" && event.timeStamp - couple.since < TAP.time
      if (short && !couple.means) camera.closer(1 / STEP)
      couple = null
    }
    doing = null
    rightButton = false
    light()
    if (fingers.size) return grab()
    if (slide && !dragging && event.type === "pointerup") camera.closer(STEP, slide.under)
    else if (byTouch && !dragging && event.type === "pointerup" && onMap(event, "[data-map-ground]"))
      lastTap = { ...at, time: event.timeStamp }
    slide = null
    delete element.dataset.dragging
    dragged = dragging
    dragging = false
  }
  const click = (event: MouseEvent) => {
    if (dragged) event.stopPropagation()
    dragged = false
  }
  /** Heard after the page has had its turn: a sign has its own press, and the board marks a click it answered. */
  const answered = (event: MouseEvent) => {
    opened = event.defaultPrevented || !onMap(event, "[data-map-ground]")
    if (opened) lastTap = null
  }
  /** The page keeps still under two fingers and under a tap that slides, which the browser would scroll it with. */
  const touch = (event: TouchEvent) => {
    if (event.cancelable && (fingers.size > 1 || slide)) event.preventDefault()
  }

  const wheel = (event: WheelEvent) => {
    const now = camera.now()
    if (!event.ctrlKey && !event.metaKey) {
      // Over the whole map the page is what most readers mean to scroll, so it is said once there.
      if (told.has("zoom") && (now?.zoom ?? 1) <= CLOSE) return
      told.add("zoom")
      return camera.say("zoom")
    }
    event.preventDefault()
    camera.say(null)
    if (!now) return
    const at = place(event)
    // A pinch on a trackpad comes as Ctrl and a wheel with no key down, in steps far smaller than a mouse wheel's.
    const far = event.deltaY * (event.deltaMode ? 0.05 : keys ? PIXEL.wheel : PIXEL.pinch)
    camera.show(holding(clampView({ ...now, zoom: now.zoom * Math.exp(-far) }), under(now, at), at))
  }
  const twice = (event: MouseEvent) => {
    const now = camera.now()
    if (!now || byTouch || opened || !onMap(event, "[data-map-ground]")) return
    if (turning(event)) camera.closer(1 / STEP)
    else camera.closer(STEP, under(now, place(event)))
  }
  const menu = (event: Event) => event.preventDefault()
  const key = (event: KeyboardEvent) => {
    if (keys === turning(event) || (!keys && !element.matches(":hover"))) return
    keys = !keys
    light()
  }
  const letGo = () => {
    keys = false
    light()
  }

  const ears = new AbortController()
  const { signal } = ears
  element.addEventListener("pointerdown", down, { signal })
  element.addEventListener("pointermove", move, { signal })
  element.addEventListener("pointerup", up, { signal })
  element.addEventListener("pointercancel", up, { signal })
  element.addEventListener("pointerleave", letGo, { signal })
  element.addEventListener("click", click, { capture: true, signal })
  element.addEventListener("touchstart", touch, { passive: false, signal })
  element.addEventListener("wheel", wheel, { passive: false, signal })
  element.addEventListener("dblclick", twice, { signal })
  element.addEventListener("contextmenu", menu, { signal })
  window.addEventListener("click", answered, { signal })
  window.addEventListener("keydown", key, { signal })
  window.addEventListener("keyup", key, { signal })
  window.addEventListener("blur", letGo, { signal })
  return () => ears.abort()
}
