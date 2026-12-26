/*
 * Entries of the browser's history held by the sheets open on a phone, so that Back, or the swipe back of a phone,
 * closes a sheet before it leaves the page, as the Wiki's search and skin viewer do through their router. Opening a
 * sheet adds an entry with the address and state of the page under it, plus the ids of the sheets open over the page.
 *
 * The app's router never learns of these entries: nobody tells it when one is added, and a step back that only leaves
 * one is kept from it. The router goes on writing as it did: what it writes while a sheet is open (a filter chosen in
 * the sheet) goes to the sheet's entry, and the page under the sheet gets it once the sheet closes, so the address stays
 * as the reader left it; a step to another address takes the place of the sheet's entry, as the skin viewer's links
 * do, so following a link from a sheet leaves no entry of the sheet behind it.
 *
 * Each app connects this once in its `main.tsx`, before its router is made, so that the step back from a sheet is
 * heard here first and kept from the router.
 */

/** Where an entry keeps the ids of the sheets open over its page. */
const KEY = "aovSheets"

type Shape = Record<string, unknown>
type Layer = { id: string; left: () => void; dropped: boolean }
/**
 * A step through the history this module asked for and has not heard yet. `close` lands on the page under a sheet,
 * which the router must not hear; `pass` lands on a page the router must hear. `forward` goes forward again on
 * landing, as a step to another address was taken while it was on its way.
 */
type Step = { how: "close" | "pass"; forward?: boolean }

/** What a history is reached through: the parts of a window this module uses. */
export type HistoryWindow = {
  history: History
  location: Location
  addEventListener: (type: "popstate", listener: (event: Event) => void, capture: boolean) => void
}

const shapeOf = (state: unknown): Shape | null => (state && typeof state === "object" ? (state as Shape) : null)

function idsOf(state: unknown): string[] {
  const ids = shapeOf(state)?.[KEY]
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : []
}

/** The place of an entry in the visit, as the router writes it. */
function placeOf(state: unknown) {
  const place = shapeOf(state)?.idx
  return typeof place === "number" ? place : undefined
}

/** `state` holding exactly `ids`, or none when there are none. */
function withIds(state: unknown, ids: readonly string[]): unknown {
  const shape = shapeOf(state)
  if (!shape) return ids.length ? { [KEY]: [...ids] } : state
  const { [KEY]: _gone, ...rest } = shape
  return ids.length ? { ...rest, [KEY]: [...ids] } : rest
}

const newId = () => Math.random().toString(36).slice(2, 10)

/** Watches the history of `win` for sheets. Gives the way for a sheet to hold an entry while it is open. */
export function sheetHistory(win: HistoryWindow) {
  const { history, location } = win
  const push = history.pushState.bind(history)
  const replace = history.replaceState.bind(history)
  /** The sheets whose entries are in the history, the first one lowest. The entry in view carries all their ids. */
  let layers: Layer[] = []
  /** The state and address the router wrote last, which the page under the sheets has once they close. */
  let page = { state: withIds(history.state, []), url: location.href }
  let step: Step | null = null
  /** What waits for that step to be heard, so it does not happen on the entry the step leaves. */
  let waiting: (() => void)[] = []

  const ids = () => layers.map((layer) => layer.id)
  const leave = (gone: Layer[]) => gone.forEach((layer) => layer.left())
  /** The entry in view as the router left it, with the ids of the sheets still open over it. */
  const settle = () => replace(withIds(page.state, ids()), "", page.url)
  const heard = () => {
    page = { state: withIds(history.state, []), url: location.href }
  }

  // A reload while a sheet was open: no sheet holds the entry any more.
  if (idsOf(history.state).length) settle()

  history.pushState = (state, unused, url) => {
    if (!layers.length && step?.how !== "close") {
      push(state, unused, url)
      heard()
      return
    }
    // From inside a sheet: the step takes the place of the sheet's entry, and the sheet closes.
    replace(state, unused, url)
    heard()
    if (step) step.forward = true
    leave(layers.splice(0))
  }
  history.replaceState = (state, unused, url) => {
    replace(withIds(state, ids()), unused, url)
    heard()
  }

  win.addEventListener(
    "popstate",
    (event) => {
      const state = history.state
      const samePage = placeOf(state) === placeOf(page.state)
      if (step) {
        const { how, forward } = step
        step = null
        if (how === "pass") heard()
        else {
          event.stopImmediatePropagation()
          if (forward) {
            step = { how: "close" }
            history.forward()
            return
          }
          settle()
        }
        waiting.splice(0).forEach((run) => run())
        return
      }
      const open = ids()
      const marked = idsOf(state)
      if (samePage && marked.length < open.length && marked.every((id) => open.includes(id))) {
        // Back from the entry of a sheet: it closes, and its page stays as the router left it.
        event.stopImmediatePropagation()
        const gone = layers.filter((layer) => !marked.includes(layer.id))
        layers = layers.filter((layer) => marked.includes(layer.id))
        leave(gone)
        settle()
        return
      }
      if (marked.some((id) => !open.includes(id))) {
        // The entry of a sheet that has closed: forward to it changes nothing, and Back steps past it.
        event.stopImmediatePropagation()
        if (!samePage) leave(layers.splice(0))
        step = { how: samePage ? "close" : "pass" }
        history.back()
        return
      }
      // A step to another page of the history: what is open over the page goes with it.
      if (!samePage) leave(layers.splice(0))
      heard()
    },
    true,
  )

  function drop(layer: Layer) {
    const at = layers.indexOf(layer)
    if (at < 0) return
    const gone = layers.splice(at)
    leave(gone.slice(1))
    step = { how: "close" }
    history.go(-gone.length)
  }

  return {
    /**
     * Adds an entry for a sheet that has just opened. `left` is told when the reader leaves the entry (Back, a step
     * further through the history, or a link followed from the sheet), so the sheet closes. Gives the way to take the
     * entry back out when the sheet closes by itself.
     */
    hold(left: () => void) {
      const layer: Layer = { id: newId(), left, dropped: false }
      const open = () => {
        if (layer.dropped) return
        layers.push(layer)
        push(withIds(page.state, ids()), "", page.url)
      }
      if (step) waiting.push(open)
      else open()
      return () => {
        layer.dropped = true
        if (step) waiting.push(() => drop(layer))
        else drop(layer)
      }
    },
    /** Does what steps through the history itself, once a sheet's entry on its way out has been left. */
    afterStep(run: () => void) {
      if (step) waiting.push(run)
      else run()
    },
  }
}

let shared: ReturnType<typeof sheetHistory> | null = null

/** Watches this window's history for sheets; once, before the app's router is made. */
export function connectSheetHistory() {
  shared ??= sheetHistory(window)
  return shared
}

/** Adds an entry of the history for an open sheet; see `sheetHistory().hold`. */
export const holdSheetEntry = (left: () => void) => connectSheetHistory().hold(left)

/** Steps through the history after the entry of a sheet that has just closed; see `sheetHistory().afterStep`. */
export const afterSheetStep = (run: () => void) => connectSheetHistory().afterStep(run)
