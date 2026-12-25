import { useState } from "react"

const AUTOPLAY = "aov-stream-autoplay"

/** Whether the next video plays by itself once one ends: on until the reader turns it off, kept in this browser. */
export function useAutoplay() {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(AUTOPLAY) !== "off"
    } catch {
      return true
    }
  })
  const set = (next: boolean) => {
    setOn(next)
    try {
      localStorage.setItem(AUTOPLAY, next ? "on" : "off")
    } catch {
      // Without storage the choice holds until the page is left.
    }
  }
  return [on, set] as const
}
