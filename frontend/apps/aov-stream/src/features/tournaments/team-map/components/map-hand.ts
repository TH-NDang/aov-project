import {
  cameraBetween,
  cameraOn,
  keptInside,
  mapPlace,
  nearer,
  type Bounds,
  type Camera,
  type Insets,
  type View,
} from "../model/map-camera.ts"
import { MAP_SIZE } from "../model/lands.ts"

type Press = { x: number; y: number }

/** What the map does with the pointer, besides moving. */
export type HandCallbacks = {
  draw: (camera: Camera, view: View, sharp: number) => void
  /** A tap or a click on a place of the map; `reach` is how far around it a finger may have meant, in map units. */
  onTap: (x: number, y: number, reach: number) => void
  /** The mouse over a place of the map and of the view, or gone. */
  onPoint: (place: { x: number; y: number; viewX: number; viewY: number } | null) => void
}

const FLIGHT = 700
/** A press that moved less than this is a tap. */
const STILL = 6
/** Two taps this close in time zoom in. */
const DOUBLE = 240
/** How long a map let go of glides on. */
const GLIDE = 260

const smooth = (part: number) => (part < 0.5 ? 4 * part ** 3 : 1 - (-2 * part + 2) ** 3 / 2)
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * Moves the camera over the map the way a hand moves a map: it drags and glides on, two fingers pinch, the wheel comes
 * nearer to what is under the pointer, two taps zoom in, and the arrow keys, plus, minus and 0 do the same from the
 * keyboard. It draws only when something moves.
 */
export class MapHand {
  camera: Camera = { x: MAP_SIZE.width / 2, y: MAP_SIZE.height / 2, scale: 0.1 }
  view: View = { width: 1, height: 1 }
  insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }
  private frame = 0
  private step: ((now: number) => boolean) | null = null
  private presses = new Map<number, Press>()
  private trail: (Press & { at: number })[] = []
  private moved = 0
  private waiting = 0
  /** What the camera was last sent to, kept in view when the map changes its size. */
  private aim: Bounds | null = null
  private wheel = { factor: 1, x: 0, y: 0 }
  /** How long the last frames of a move took, and whether they were too long to keep every pixel while it moves. */
  private pace = { last: 0, frames: 0, slow: 0 }
  private rough = false
  private settling = 0

  private readonly canvas: HTMLCanvasElement
  private readonly callbacks: HandCallbacks

  constructor(canvas: HTMLCanvasElement, callbacks: HandCallbacks) {
    this.canvas = canvas
    this.callbacks = callbacks
  }

  /** Listens to the canvas, a `still` one for its size alone; gives back what stops it. */
  attach(still = false) {
    const { canvas } = this
    const stop = new AbortController()
    const size = new ResizeObserver(() => this.measure())
    size.observe(canvas)
    if (!still) this.listen(stop.signal)
    return () => {
      stop.abort()
      size.disconnect()
      cancelAnimationFrame(this.frame)
      window.clearTimeout(this.waiting)
      window.clearTimeout(this.settling)
      this.frame = 0
    }
  }

  private listen(signal: AbortSignal) {
    const { canvas } = this
    canvas.addEventListener("pointerdown", (event) => this.press(event), { signal })
    canvas.addEventListener("pointermove", (event) => this.move(event), { signal })
    canvas.addEventListener("pointerup", (event) => this.lift(event, true), { signal })
    canvas.addEventListener("pointercancel", (event) => this.lift(event, false), { signal })
    canvas.addEventListener("pointerleave", () => this.callbacks.onPoint(null), { signal })
    canvas.addEventListener("wheel", (event) => this.roll(event), { signal, passive: false })
    canvas.addEventListener("dblclick", (event) => this.zoom(2, event.offsetX, event.offsetY), { signal })
    canvas.addEventListener("keydown", (event) => this.key(event), { signal })
  }

  /** Whether the view is taller than it is wide, as on a phone. */
  upright = () => this.canvas.clientHeight > this.canvas.clientWidth

  redraw() {
    if (!this.frame) this.frame = requestAnimationFrame((now) => this.turn(now))
  }

  /** Sends the camera to a part of the map, at once when `flown` is false. */
  show(bounds: Bounds, flown = true) {
    const goal = keptInside(cameraOn(bounds, this.view, this.insets), this.view, MAP_SIZE)
    this.fly(goal, flown)
    this.aim = bounds
  }

  /** Moves the map just enough for a place to stand clear of what covers the edges. */
  uncover(x: number, y: number, room: number) {
    const { camera, view, insets } = this
    const edge = Math.min(room * camera.scale, Math.min(view.width, view.height) / 4)
    const atX = (x - camera.x) * camera.scale + view.width / 2
    const atY = (y - camera.y) * camera.scale + view.height / 2
    const toX = Math.min(view.width - insets.right - edge, Math.max(insets.left + edge, atX))
    const toY = Math.min(view.height - insets.bottom - edge, Math.max(insets.top + edge, atY))
    if (toX === atX && toY === atY) return
    this.fly({
      ...camera,
      x: camera.x + (atX - toX) / camera.scale,
      y: camera.y + (atY - toY) / camera.scale,
    })
  }

  zoom(factor: number, x = this.view.width / 2, y = this.view.height / 2) {
    this.fly(nearer(this.camera, this.view, MAP_SIZE, factor, x, y), true, 260)
  }

  private fly(goal: Camera, flown = true, lasting = FLIGHT) {
    const to = keptInside(goal, this.view, MAP_SIZE)
    this.aim = null
    if (!flown || calm()) {
      this.step = null
      this.camera = to
      return this.redraw()
    }
    const from = this.camera
    let start = 0
    this.run((now) => {
      start ||= now
      const part = Math.min(1, (now - start) / lasting)
      this.camera = keptInside(cameraBetween(from, to, smooth(part)), this.view, MAP_SIZE)
      return part < 1
    })
  }

  private run(step: (now: number) => boolean) {
    this.step = step
    this.redraw()
  }

  private turn(now: number) {
    this.frame = 0
    this.keepPace(now)
    if (this.step && !this.step(now)) this.step = null
    this.callbacks.draw(this.camera, this.view, this.sharpness())
    if (this.step) this.redraw()
  }

  private sharpness = () => Math.min(this.rough ? 1 : 2, window.devicePixelRatio || 1)

  /**
   * A device that cannot draw every pixel in time draws the map at half the sharpness while it moves, and sharp again once
   * it rests.
   */
  private keepPace(now: number) {
    const { pace } = this
    const took = now - pace.last
    pace.last = now
    if (took > 200) pace.frames = pace.slow = 0
    else {
      pace.frames += 1
      if (took > 34) pace.slow += 1
    }
    if (!this.rough && pace.frames >= 8 && pace.slow > pace.frames / 2 && this.sharpness() > 1) this.setRough(true)
    if (pace.frames >= 8) pace.frames = pace.slow = 0
    if (!this.rough) return
    window.clearTimeout(this.settling)
    this.settling = window.setTimeout(() => {
      this.setRough(false)
      this.callbacks.draw(this.camera, this.view, this.sharpness())
    }, 160)
  }

  private setRough(rough: boolean) {
    this.rough = rough
    this.size()
  }

  private size() {
    this.canvas.width = Math.round(this.view.width * this.sharpness())
    this.canvas.height = Math.round(this.view.height * this.sharpness())
  }

  private measure() {
    const { canvas } = this
    const [width, height] = [canvas.clientWidth, canvas.clientHeight]
    if (!width || !height) return
    this.view = { width, height }
    this.size()
    if (this.aim) this.show(this.aim, false)
    else this.camera = keptInside(this.camera, this.view, MAP_SIZE)
    // The canvas is empty after a change of size, so it is drawn before the next paint.
    this.callbacks.draw(this.camera, this.view, this.sharpness())
  }

  private press(event: PointerEvent) {
    if (event.pointerType === "mouse" && event.button !== 0) return
    this.canvas.setPointerCapture(event.pointerId)
    this.step = null
    this.presses.set(event.pointerId, { x: event.offsetX, y: event.offsetY })
    this.trail = []
    if (this.presses.size === 1) this.moved = 0
    else this.moved = Infinity
    this.canvas.dataset.held = ""
  }

  private move(event: PointerEvent) {
    const [x, y] = [event.offsetX, event.offsetY]
    const before = this.presses.get(event.pointerId)
    if (!before) {
      if (event.pointerType !== "mouse") return
      const [mapX, mapY] = mapPlace(this.camera, this.view, x, y)
      return this.callbacks.onPoint({ x: mapX, y: mapY, viewX: x, viewY: y })
    }
    const other = [...this.presses].find(([id]) => id !== event.pointerId)?.[1]
    this.moved += Math.hypot(x - before.x, y - before.y)
    this.presses.set(event.pointerId, { x, y })
    if (this.moved < STILL) return
    this.aim = null
    this.callbacks.onPoint(null)
    if (other) {
      const [was, is] = [before, { x, y }].map((point) => Math.hypot(point.x - other.x, point.y - other.y))
      const middle = { x: (x + other.x) / 2, y: (y + other.y) / 2 }
      this.pan((x - before.x) / 2, (y - before.y) / 2)
      this.camera = nearer(this.camera, this.view, MAP_SIZE, is! / Math.max(1, was!), middle.x, middle.y)
    } else {
      // The first step makes up for the pixels that decided it was no tap.
      this.pan(x - before.x, y - before.y)
      this.trail.push({ x, y, at: event.timeStamp })
      if (this.trail.length > 8) this.trail.shift()
    }
    this.redraw()
  }

  private pan(x: number, y: number) {
    const { camera } = this
    this.camera = keptInside(
      { ...camera, x: camera.x - x / camera.scale, y: camera.y - y / camera.scale },
      this.view,
      MAP_SIZE,
    )
  }

  private lift(event: PointerEvent, meant: boolean) {
    if (!this.presses.delete(event.pointerId)) return
    if (this.presses.size) return
    delete this.canvas.dataset.held
    if (this.moved < STILL) {
      if (meant) this.tap(event)
      return
    }
    const last = this.trail.at(-1)
    const first = this.trail.find(({ at }) => event.timeStamp - at < 90)
    this.trail = []
    if (!last || !first || last.at <= first.at || calm()) return
    let [paceX, paceY] = [(last.x - first.x) / (last.at - first.at), (last.y - first.y) / (last.at - first.at)]
    if (Math.hypot(paceX, paceY) < 0.08) return
    let before = 0
    this.run((now) => {
      const passed = before ? Math.min(40, now - before) : 16
      before = now
      this.pan(paceX * passed, paceY * passed)
      const slowed = Math.exp(-passed / GLIDE)
      paceX *= slowed
      paceY *= slowed
      return Math.hypot(paceX, paceY) > 0.02
    })
  }

  private tap(event: PointerEvent) {
    const touch = event.pointerType !== "mouse"
    const [x, y] = [event.offsetX, event.offsetY]
    const tell = () => {
      this.waiting = 0
      const [mapX, mapY] = mapPlace(this.camera, this.view, x, y)
      this.callbacks.onTap(mapX, mapY, touch ? 14 / this.camera.scale : 0)
    }
    if (!touch) return tell()
    // A finger's tap waits for a second one, which zooms in instead of opening a team.
    if (this.waiting) {
      window.clearTimeout(this.waiting)
      this.waiting = 0
      return this.zoom(2, x, y)
    }
    this.waiting = window.setTimeout(tell, DOUBLE)
  }

  private roll(event: WheelEvent) {
    event.preventDefault()
    const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 18 : 1
    // A trackpad's pinch comes as a wheel with Ctrl held, in far smaller steps.
    const factor = Math.exp(-event.deltaY * lines * (event.ctrlKey ? 0.01 : 0.0018))
    this.aim = null
    this.wheel = { factor: this.wheel.factor * factor, x: event.offsetX, y: event.offsetY }
    if (calm()) {
      this.camera = nearer(this.camera, this.view, MAP_SIZE, this.wheel.factor, event.offsetX, event.offsetY)
      this.wheel.factor = 1
      return this.redraw()
    }
    let before = 0
    this.run((now) => {
      const passed = before ? Math.min(40, now - before) : 16
      before = now
      const part = 1 - Math.exp(-passed / 55)
      const turned = this.wheel.factor ** part
      this.wheel.factor /= turned
      this.camera = nearer(this.camera, this.view, MAP_SIZE, turned, this.wheel.x, this.wheel.y)
      if (Math.abs(Math.log(this.wheel.factor)) > 0.002) return true
      this.wheel.factor = 1
      return false
    })
  }

  private key(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const step = 90 / this.camera.scale
    const ways: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const way = ways[event.key]
    if (way) this.fly({ ...this.camera, x: this.camera.x + way[0], y: this.camera.y + way[1] }, true, 200)
    else if (event.key === "+" || event.key === "=") this.zoom(1.6)
    else if (event.key === "-") this.zoom(1 / 1.6)
    else return
    event.preventDefault()
  }
}
