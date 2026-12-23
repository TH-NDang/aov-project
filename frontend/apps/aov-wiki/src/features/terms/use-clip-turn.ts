import { useCallback, useEffect, useRef, useState, type FocusEvent, type RefObject } from "react"
import { useMediaQuery } from "../../lib/use-media-query"

/** Stays this long before a clip starts, so a pointer or a scroll passing over the cards loads none of them. */
const DWELL = 250

/** A reader who saves data opens a clip to see it; nothing plays by itself. */
const savesData = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true

/**
 * When a card's clip plays on the page. With a mouse it plays while the card is pointed at or reached by the keyboard.
 * On a touch screen the clip that stands in the middle of the screen plays, one card at a time. With reduced motion
 * nothing plays by itself.
 */
export function useClipTurn(frame: RefObject<HTMLElement | null>) {
  const points = useMediaQuery("(hover: hover) and (pointer: fine)")
  const still = useMediaQuery("(prefers-reduced-motion: reduce)")
  const [playing, setPlaying] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  const ask = useCallback((next: boolean) => {
    window.clearTimeout(timer.current)
    if (next) timer.current = window.setTimeout(() => setPlaying(true), DWELL)
    else setPlaying(false)
  }, [])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  useEffect(() => {
    const element = frame.current
    if (!element || points || still || savesData() || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(([entry]) => ask(entry!.intersectionRatio > 0.98), {
      rootMargin: "-30% 0px",
      threshold: [0, 0.99],
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
      ask(false)
    }
  }, [frame, points, still, ask])

  const card =
    points && !still
      ? {
          onPointerEnter: () => ask(true),
          onPointerLeave: () => ask(false),
          onFocus: (event: FocusEvent) => event.target.matches(":focus-visible") && ask(true),
          onBlur: () => ask(false),
        }
      : undefined
  return { playing: playing && !still, card }
}
