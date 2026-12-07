import { useLayoutEffect, useMemo, useState, type MouseEvent, type PointerEvent } from "react"
import { followedPan, panInside, READABLE, revealedPan, staffZooms, zoomedPan } from "../../../lib/staff-view"
import type { Chapter } from "../../../lib/watch-types"

/** Pixels a press moves sideways before it drags the staff along; less is a press. */
const SLOP = 5
/** Milliseconds after the reader moved the staff, or the mouse over it, during which it does not follow the video. */
const LEFT_ALONE = 8000
/** How far a pixel of the wheel zooms, with Ctrl held or in a pinch of the touchpad. */
const WHEEL_ZOOM = 0.0025

/** What the view is given each time the staff is drawn. */
type Given = { chapter: Chapter; track: number; most: number; onMove(): void }

/** Safari's own event for a pinch of the touchpad. */
type Pinched = Event & { scale: number; clientX: number }

/**
 * The window a staff shows of its game: how far it is zoomed in and how far along it is panned. A zoom is the staff's
 * to draw, which `setZoom` asks for; the pan moves the plane under the view at once. It lives as long as the staff of
 * one game.
 */
function staffView(setZoom: (zoom: number) => void) {
  let given: Given | null = null
  let view: HTMLDivElement | null = null
  let plane: HTMLDivElement | null = null
  let zoom = 1
  let pan = 0
  // The pan a zoom asked for, placed once the plane is drawn as wide as that zoom makes it.
  let pending: number | null = null
  // Where the video is on the plane, while it is in this game.
  let head: number | null = null
  let touched = -Infinity
  let followed = false
  let dragged = false
  let press: { id: number; x: number; pan: number; moved: boolean } | null = null
  let pinch: { distance: number; zoom: number; anchor: number } | null = null
  let gesture = 1
  const touches = new Map<number, { x: number; y: number }>()

  const now = () => pending ?? pan
  const touch = () => {
    touched = performance.now()
  }
  const left = (clientX: number) => clientX - (view?.getBoundingClientRect().left ?? 0)

  /** Moves the plane under the view; `glide` eases it there, as when it follows the video. */
  function place(to: number, glide = false) {
    if (!given || given.track <= 0) return
    const { track } = given
    pan = panInside(to, track * zoom, track)
    if (plane) {
      plane.toggleAttribute("data-glide", glide)
      plane.style.transform = pan ? `translateX(${-pan}px)` : ""
      plane.style.setProperty("--pan", `${pan}px`)
      plane.style.setProperty("--track", `${track}px`)
    }
    view?.style.setProperty("--rail-from", `${(pan / (track * zoom)) * 100}%`)
    view?.style.setProperty("--rail-size", `${100 / zoom}%`)
    given.onMove()
  }

  /** Zooms to `to`, keeping the second under `anchor` where it is: the place of the video while in sight, else the middle. */
  function zoomTo(to: number, anchor?: number) {
    if (!given) return
    const { chapter, track, most } = given
    const next = Math.min(most, Math.max(1, to))
    if (Math.abs(next - zoom) < 0.001) return
    const at = now()
    const point = anchor ?? (head != null && head >= at && head <= at + track ? head - at : track / 2)
    pending = zoomedPan(chapter, track, { zoom, pan: at }, next, point)
    zoom = next
    setZoom(next)
  }

  function startPinch() {
    const [a, b] = [...touches.values()]
    if (!a || !b) return
    press = null
    view?.removeAttribute("data-drag")
    pinch = { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), zoom, anchor: left((a.x + b.x) / 2) }
  }

  function end(event: PointerEvent<HTMLElement>) {
    touches.delete(event.pointerId)
    if (touches.size < 2) pinch = null
    if (press?.id !== event.pointerId) return
    press = null
    view?.removeAttribute("data-drag")
  }

  function wheel(event: WheelEvent) {
    if (!given) return
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? given.track : 1
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault()
      touch()
      zoomTo(zoom * Math.exp(-event.deltaY * unit * WHEEL_ZOOM), left(event.clientX))
      return
    }
    const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.shiftKey ? event.deltaY : 0
    if (!sideways || zoom <= 1.001) return
    event.preventDefault()
    touch()
    place(now() + sideways * unit)
  }

  // Safari pinches the touchpad with gesture events, and fingers with them too, which the pointers already zoom.
  function gestureStart(event: Event) {
    event.preventDefault()
    gesture = zoom
  }
  function gestureChange(event: Event) {
    event.preventDefault()
    if (touches.size) return
    const { scale, clientX } = event as Pinched
    touch()
    zoomTo(gesture * scale, left(clientX))
  }

  return {
    /** Takes what the staff is drawn with; before anything else each time it is drawn. */
    give(next: Given) {
      given = next
    },
    /** Places the pan of a zoom once the plane is drawn at it, or keeps the pan on a plane that changed its width. */
    drawn(own: number) {
      // A zoom asked for since this draw began is drawn next.
      if (pending != null && Math.abs(own - zoom) > 0.001) return
      zoom = own
      const to = now()
      pending = null
      place(to)
    },
    zoomTo(to: number, anchor?: number) {
      touch()
      zoomTo(to, anchor)
    },
    /** Zooms by `factor`, at a point of the plane while it is in sight. */
    zoomBy(factor: number, x?: number) {
      touch()
      const at = now()
      zoomTo(zoom * factor, x != null && given && x >= at && x <= at + given.track ? x - at : undefined)
    },
    /** Follows the place of the video, on the plane, or null while it is in another game. */
    follow(x: number | null) {
      head = x
      if (x == null || !given || press?.moved || pinch || performance.now() - touched < LEFT_ALONE) return
      const next = followedPan(x, now(), given.track, given.track * zoom)
      if (Math.abs(next - now()) > 0.5) place(next, followed)
      followed = true
    },
    /** Brings a point of the plane into sight, as the keys go along the marks. */
    reveal(x: number) {
      if (!given) return
      const next = revealedPan(x, now(), given.track, given.track * zoom)
      if (Math.abs(next - now()) < 0.5) return
      touch()
      place(next, true)
    },
    /** How far the plane is panned, which the words over the staff stand by. */
    pan: now,
    /** Whether a press is dragging the staff along. */
    dragging: () => !!press?.moved || !!pinch,
    plane: () => plane,
    planeRef(element: HTMLDivElement | null) {
      plane = element
    },
    viewRef(element: HTMLDivElement | null) {
      view = element
      if (!element) return
      element.addEventListener("wheel", wheel, { passive: false })
      element.addEventListener("gesturestart", gestureStart)
      element.addEventListener("gesturechange", gestureChange)
      return () => {
        element.removeEventListener("wheel", wheel)
        element.removeEventListener("gesturestart", gestureStart)
        element.removeEventListener("gesturechange", gestureChange)
        view = null
      }
    },
    handlers: {
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (event.pointerType === "mouse" && event.button !== 0) return
        dragged = false
        if (event.pointerType === "touch") touches.set(event.pointerId, { x: event.clientX, y: event.clientY })
        if (touches.size >= 2) return startPinch()
        press = { id: event.pointerId, x: event.clientX, pan: now(), moved: false }
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        // A mouse over the staff is reading it: the staff stays still under it a while.
        if (event.pointerType === "mouse") touch()
        if (touches.has(event.pointerId)) touches.set(event.pointerId, { x: event.clientX, y: event.clientY })
        if (pinch) {
          const [a, b] = [...touches.values()]
          if (!a || !b) return
          touch()
          zoomTo((pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.distance, pinch.anchor)
          return
        }
        if (!press || press.id !== event.pointerId) return
        const moved = event.clientX - press.x
        if (!press.moved) {
          if (Math.abs(moved) < SLOP || zoom <= 1.001) return
          press.moved = dragged = true
          view?.setAttribute("data-drag", "")
          if (event.pointerType === "mouse") event.currentTarget.setPointerCapture(event.pointerId)
        }
        touch()
        place(press.pan - moved)
      },
      onPointerUp: end,
      onPointerCancel: end,
      // A drag ends where it began on a mark or the staff: the press that follows it plays nothing.
      onClickCapture(event: MouseEvent<HTMLElement>) {
        if (!dragged) return
        dragged = false
        event.preventDefault()
        event.stopPropagation()
      },
    },
  }
}

export type StaffView = ReturnType<typeof staffView>

/**
 * How far the staff of a game is zoomed in, and the view that pans it: at first so far that the marks of a lane stand
 * apart where they happened, a game that nearly fits whole. The reader zooms with the buttons, Ctrl and the wheel, a
 * pinch or the keys, and drags the staff along or turns the wheel sideways; while the video plays, the staff follows its
 * place unless the reader moved it, or the mouse over it, a moment ago. `onMove` is told each time the plane moves.
 */
export function useStaffView(chapter: Chapter, track: number, size: "wide" | "phone", onMove: () => void) {
  const { first, most } = useMemo(() => staffZooms(chapter, track, READABLE[size]), [chapter, track, size])
  const [picked, setPicked] = useState<number | null>(null)
  const [view] = useState(() => staffView(setPicked))
  const zoom = Math.min(most, Math.max(1, picked ?? first))
  useLayoutEffect(() => {
    view.give({ chapter, track, most, onMove })
  })
  useLayoutEffect(() => {
    view.drawn(zoom)
  }, [view, zoom, track])
  return { view, zoom, first, most }
}
