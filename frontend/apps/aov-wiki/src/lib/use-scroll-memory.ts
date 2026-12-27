import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useLocation, useNavigationType, type Location, type NavigationType } from "react-router"
import { useRevealedRows } from "@aov/ui/hooks/use-revealed-rows"
import { entryName, keptRows, placeMemory, scrollArrival } from "./scroll-places"

const STORED = "aov-wiki:scroll-places:v1"
/** How long a page that is still loading may take to grow back to where the reader stood. */
const PATIENCE = 3000
/** How long a page back in its place is still held, while pictures and late rows settle. */
const SETTLE = 300

function storedPlaces() {
  try {
    return sessionStorage.getItem(STORED)
  } catch {
    return null
  }
}

const memory = placeMemory(typeof window === "undefined" ? null : storedPlaces())

/** The page was reloaded, or the browser went back or forward to it from another site. */
function documentReturned() {
  const [entry] = performance.getEntriesByType?.("navigation") ?? []
  const type = (entry as PerformanceNavigationTiming | undefined)?.type
  return type === "reload" || type === "back_forward"
}

/**
 * Holds the window at the height `topOf` gives while the page grows (rows drawn late, pictures, a list that reveals
 * more as its end comes into view), until it has stood there for `settle`, the reader moves or the wait runs out. The
 * height is asked for again each time, so a part of the page stays in view while what is above it grows. Gives back
 * what ends the hold early.
 */
export function holdPlace(topOf: () => number, settle = SETTLE) {
  const started = performance.now()
  let settling = 0
  const watch = new ResizeObserver(() => stand())
  const inputs = ["wheel", "touchstart", "keydown", "pointerdown"] as const
  const stop = () => {
    window.clearTimeout(settling)
    watch.disconnect()
    for (const input of inputs) window.removeEventListener(input, stop)
  }
  const stand = () => {
    const top = topOf()
    window.scrollTo(0, top)
    if (Math.abs(window.scrollY - top) < 2) settling ||= window.setTimeout(stop, settle)
    else if (performance.now() - started > PATIENCE) stop()
  }
  for (const input of inputs) window.addEventListener(input, stop, { passive: true })
  watch.observe(document.body)
  stand()
  return stop
}

/** Whether the reader has gone from the page the document opened with to another one. */
let stepped = false

/**
 * Whether a page opens where the reader left it, after a reload or a step back or forward: one that would go to a part
 * its address names leaves the scroll alone then.
 */
export function opensWhereLeft(location: Location, action: NavigationType) {
  if (memory.recall(entryName(location))?.top === undefined) return false
  return stepped ? action === "POP" : documentReturned()
}

/**
 * Keeps where the reader stands on each page of the tab. Opening a page starts at its top; going back or forward finds
 * the page where it was left, also after a reload. `scrollKey` names the page: steps that keep it (a tab, a filter)
 * leave the window where it is.
 */
export function useScrollMemory(scrollKey: string) {
  const location = useLocation()
  const action = useNavigationType()
  const entry = entryName(location)
  const here = useRef({ entry, scrollKey })
  const release = useRef<(() => void) | null>(null)
  /** Where the window stood when the entry in view was opened. */
  const opened = useRef(0)

  useEffect(() => {
    const before = window.history.scrollRestoration
    window.history.scrollRestoration = "manual"
    opened.current = window.scrollY
    const first = memory.recall(here.current.entry)?.top
    if (first && !window.location.hash && documentReturned()) release.current = holdPlace(() => first)
    const write = () => memory.remember(here.current.entry, { top: window.scrollY })
    const keep = () => {
      try {
        sessionStorage.setItem(STORED, memory.save())
      } catch {
        // The next visit then starts at the top, as one without storage does.
      }
    }
    window.addEventListener("scroll", write, { passive: true })
    window.addEventListener("pagehide", keep)
    return () => {
      window.history.scrollRestoration = before
      release.current?.()
      window.removeEventListener("scroll", write)
      window.removeEventListener("pagehide", keep)
    }
  }, [])

  // Before the new page is painted, so it never shows at the place of the page left.
  useLayoutEffect(() => {
    const from = here.current
    if (from.entry === entry) return
    stepped = true
    // The entry left was never scrolled: a step back to it still finds it where it was opened.
    if (memory.recall(from.entry)?.top === undefined) memory.remember(from.entry, { top: opened.current })
    here.current = { entry, scrollKey }
    release.current?.()
    release.current = null
    const place = memory.recall(entry)?.top
    const arrival = scrollArrival({ action, pageChanged: from.scrollKey !== scrollKey, hash: location.hash, place })
    if (arrival === "restore" && place !== undefined) release.current = holdPlace(() => place)
    else if (arrival === "top") window.scrollTo(0, 0)
    opened.current = window.scrollY
  }, [entry, scrollKey, action, location.hash])
}

/**
 * The rows of a list in memory to draw, `step` more each time the reader nears its end. How many were drawn belongs to
 * the entry of the history, so a reader who comes back finds them all at once and the place they left is there to
 * return to. A new `scope` (region, language, order) starts from the first rows.
 */
export function useKeptRows<T>(rows: readonly T[], scope: string, step: number) {
  const location = useLocation()
  const entry = entryName(location)
  const [kept] = useState(() => memory.recall(entry))
  const revealed = useRevealedRows(rows, scope, step, keptRows(kept, scope))
  const drawn = revealed.rows.length
  useEffect(() => {
    if (drawn > step) memory.remember(entry, { rows: { scope, count: drawn } })
  }, [entry, scope, drawn, step])
  return revealed
}
