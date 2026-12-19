import { useEffect, useState } from "react"

/** How far the page must travel one way before a bar tucks away or comes back, so a jittery thumb moves nothing. */
const TUCK_AFTER = 28
const SHOW_AFTER = 12
/** Near the top of the page or its end the bar always shows: there is nothing to read under it there. */
const TOP_ROOM = 120
const END_ROOM = 96

function typingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target instanceof HTMLTextAreaElement) return true
  return target instanceof HTMLInputElement && !["checkbox", "radio", "range", "button", "submit"].includes(target.type)
}

/**
 * Whether a bar pinned to the bottom of a phone screen should step out of the way: while the reader scrolls down
 * through a page, and while they type, when the keyboard needs the room. Scrolling back up a little brings it back.
 * A bar at the top of the screen passes `whileTyping: false`: the keyboard takes no room from it, and a field pinned
 * under it should not jump while the reader types in it.
 */
export function useScrollTuck(enabled = true, { whileTyping = true }: { whileTyping?: boolean } = {}) {
  const [scrolledAway, setScrolledAway] = useState(false)
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    if (!enabled) return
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
        setScrolledAway(false)
        return
      }
      travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta
      if (travel > TUCK_AFTER) setScrolledAway(true)
      else if (travel < -SHOW_AFTER) setScrolledAway(false)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(read)
    }
    const onFocusIn = (event: FocusEvent) => setTyping(typingTarget(event.target))
    const onFocusOut = () => setTyping(false)
    window.addEventListener("scroll", onScroll, { passive: true })
    document.addEventListener("focusin", onFocusIn)
    document.addEventListener("focusout", onFocusOut)
    return () => {
      window.removeEventListener("scroll", onScroll)
      document.removeEventListener("focusin", onFocusIn)
      document.removeEventListener("focusout", onFocusOut)
      cancelAnimationFrame(frame)
    }
  }, [enabled])
  return enabled && (scrolledAway || (whileTyping && typing))
}
