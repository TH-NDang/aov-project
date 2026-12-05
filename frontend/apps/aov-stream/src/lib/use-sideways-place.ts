import { useEffectEvent, useLayoutEffect, type RefObject } from "react"
import { useEntryPlace } from "./use-entry-state.ts"

/**
 * Keeps how far a strip that scrolls sideways was scrolled, for the entry of the history, so that coming back to the
 * page, such as from a match opened in it, finds the strip where it was left. A first visit opens it where `first` says,
 * such as at the round being played; `layout` names what the strip shows, and a new one places it again.
 */
export function useSidewaysPlace(
  strip: RefObject<HTMLElement | null>,
  name: string,
  first: (strip: HTMLElement) => number | null,
  layout: unknown,
) {
  const place = useEntryPlace(name)
  const opening = useEffectEvent(first)
  useLayoutEffect(() => {
    const box = strip.current
    if (!box) return
    const start = place.recall() ?? opening(box)
    if (start != null) box.scrollLeft = start
    let frame = 0
    const keep = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => place.remember(box.scrollLeft))
    }
    box.addEventListener("scroll", keep, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      box.removeEventListener("scroll", keep)
    }
  }, [strip, place, layout])
}
