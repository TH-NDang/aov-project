import { useLayoutEffect, useSyncExternalStore } from "react"

/**
 * The rooms on the page that have the whole screen: the watch room of a phone turned sideways, whose video and chat
 * take the height of the screen. The shell leaves the bar at the bottom (stream-phone-dock.tsx) out meanwhile, as it
 * would stand over them.
 */
let rooms = 0
const listeners = new Set<() => void>()

function tell() {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Takes the whole screen while `whole` holds and the caller stands; before it is drawn, so the bar never shows. */
export function useWholeScreen(whole: boolean) {
  useLayoutEffect(() => {
    if (!whole) return
    rooms += 1
    tell()
    return () => {
      rooms -= 1
      tell()
    }
  }, [whole])
}

/** Whether a room on the page has the whole screen. */
export function useScreenTaken() {
  return useSyncExternalStore(
    subscribe,
    () => rooms > 0,
    () => false,
  )
}
