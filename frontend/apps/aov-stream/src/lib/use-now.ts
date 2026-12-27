import { useSyncExternalStore } from "react"

const MINUTE = 60_000
let now = Date.now()
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function read() {
  now = Date.now()
  listeners.forEach((notify) => notify())
}

/** Reads the time as each minute begins, so a clock on the page turns with the one on the reader's desk. */
function waitForMinute() {
  timer = setTimeout(
    () => {
      read()
      waitForMinute()
    },
    MINUTE - (Date.now() % MINUTE),
  )
}

/** A tab in the background, or a computer asleep, holds its timers back: the time is read again on return. */
const onReturn = () => {
  if (!document.hidden) read()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) {
    // Nobody read the time since the last page that showed one.
    now = Date.now()
    waitForMinute()
    document.addEventListener("visibilitychange", onReturn)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size) return
    clearTimeout(timer)
    document.removeEventListener("visibilitychange", onReturn)
  }
}

/** The current time, which moves as each minute begins: a match that starts turns live without a reload. */
export function useNow() {
  return useSyncExternalStore(subscribe, () => now)
}
