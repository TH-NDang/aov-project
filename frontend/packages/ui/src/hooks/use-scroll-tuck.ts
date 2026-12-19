import { useSyncExternalStore } from "react"

/** How far the page must travel one way before a bar tucks away or comes back, so a jittery thumb moves nothing. */
const TUCK_AFTER = 28
const SHOW_AFTER = 12
/** Near the top of the page or its end the bar always shows: there is nothing to read under it there. */
const TOP_ROOM = 120
const END_ROOM = 96

type Tuck = { readonly away: boolean; readonly typing: boolean }

const AT_REST: Tuck = { away: false, typing: false }

function typingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target instanceof HTMLTextAreaElement) return true
  return target instanceof HTMLInputElement && !["checkbox", "radio", "range", "button", "submit"].includes(target.type)
}

/*
 * One reading of the page's scroll for every bar on it. The bar at the top and the bar at the bottom used to read the
 * scroll each on its own and could turn a frame or more apart, so one moved before the other; now they turn in the
 * same frame and the same render.
 */
let tuck = AT_REST
const listeners = new Set<() => void>()
let stop: (() => void) | undefined

function write(next: Partial<Tuck>) {
  const merged = { ...tuck, ...next }
  if (merged.away === tuck.away && merged.typing === tuck.typing) return
  tuck = merged
  for (const listener of listeners) listener()
}

function watch() {
  let last = window.scrollY
  let travel = 0
  let frame = 0
  const read = () => {
    frame = 0
    const y = window.scrollY
    const delta = y - last
    last = y
    const end = document.documentElement.scrollHeight - window.innerHeight - END_ROOM
    if (y < TOP_ROOM || y > end) {
      travel = 0
      write({ away: false })
      return
    }
    travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta
    if (travel > TUCK_AFTER) write({ away: true })
    else if (travel < -SHOW_AFTER) write({ away: false })
  }
  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(read)
  }
  const onFocusIn = (event: FocusEvent) => write({ typing: typingTarget(event.target) })
  const onFocusOut = () => write({ typing: false })
  window.addEventListener("scroll", onScroll, { passive: true })
  document.addEventListener("focusin", onFocusIn)
  document.addEventListener("focusout", onFocusOut)
  return () => {
    window.removeEventListener("scroll", onScroll)
    document.removeEventListener("focusin", onFocusIn)
    document.removeEventListener("focusout", onFocusOut)
    cancelAnimationFrame(frame)
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) stop = watch()
  return () => {
    listeners.delete(listener)
    if (listeners.size) return
    stop?.()
    stop = undefined
    tuck = AT_REST
  }
}

const snapshot = () => tuck
const serverSnapshot = () => AT_REST

/**
 * Whether a bar pinned to the edge of a phone screen should step out of the way: while the reader scrolls down
 * through a page, and while they type, when the keyboard needs the room. Scrolling back up a little brings it back.
 * A bar at the top of the screen passes `whileTyping: false`: the keyboard takes no room from it, and a field pinned
 * under it should not jump while the reader types in it. Every bar on the page shares one reading of the scroll, so
 * they all step away and come back together.
 */
export function useScrollTuck(enabled = true, { whileTyping = true }: { whileTyping?: boolean } = {}) {
  const { away, typing } = useSyncExternalStore(subscribe, snapshot, serverSnapshot)
  return enabled && (away || (whileTyping && typing))
}
