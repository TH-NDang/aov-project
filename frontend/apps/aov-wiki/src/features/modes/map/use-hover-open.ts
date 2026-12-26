import { useEffect, useRef, type PointerEvent } from "react"

/** How long a mouse rests on the button before the panel opens, and how long it may be away from both, in milliseconds. */
const RESTS = 120
const AWAY = 280

/**
 * A panel that shows while a mouse rests on its button or on itself. A press on either keeps it until it is closed; on a
 * touch screen, which has no resting pointer, the press alone opens it. `peek` shows and hides it for the mouse and
 * `keep` opens it for good.
 */
export function useHoverOpen({
  open,
  peek,
  keep,
}: {
  open: boolean
  peek: (open: boolean) => void
  keep: (open: boolean) => void
}) {
  const timer = useRef(0)
  const kept = useRef(false)
  useEffect(() => {
    if (!open) kept.current = false
  }, [open])
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const stay = () => {
    window.clearTimeout(timer.current)
    if (kept.current) return
    kept.current = true
    keep(true)
  }
  const wait = (event: PointerEvent, opens: boolean) => {
    if (event.pointerType !== "mouse") return
    window.clearTimeout(timer.current)
    if (kept.current || (opens && open)) return
    timer.current = window.setTimeout(() => peek(opens), opens ? RESTS : AWAY)
  }
  const hover = {
    onPointerEnter: (event: PointerEvent) => wait(event, true),
    onPointerLeave: (event: PointerEvent) => wait(event, false),
  }
  return {
    button: { ...hover, onClick: () => (open && kept.current ? keep(false) : stay()) },
    panel: { ...hover, onPointerDownCapture: stay },
  }
}
