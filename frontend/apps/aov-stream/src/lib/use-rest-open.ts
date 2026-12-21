import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"

/** How long a mouse rests on a button before what it opens shows. */
const OPEN_DELAY = 120
/** How long after the mouse has left the button and what it opened that closes again. */
const CLOSE_DELAY = 260

type Opened = "press" | "rest" | null

/**
 * A menu or panel that a mouse resting on its button opens on a wide screen, as a press would, and that closes again
 * once the mouse has left both the button and the panel. A press on the button while it stands open that way keeps it
 * open as if pressed open; one a press opened stays until it is closed as before. A touch or a pen only presses, and on
 * a phone, where the panel is a sheet, nothing rests. The menu that uses it must not be modal: a modal one takes the
 * pointer from the page, and the mouse would seem to leave the button it still rests on.
 */
export function useRestOpen() {
  const compact = usePageLayout() === "compact"
  const [opened, setOpened] = useState<Opened>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  // How the panel last opened, still known as it closes: one the mouse opened leaves the focus where it is.
  const how = useRef<Opened>(null)
  // The press that kept a rested panel open is one gesture with its click, which must not close it again.
  const kept = useRef(false)
  useEffect(() => () => clearTimeout(timer.current), [])
  const later = (act: () => void, delay: number) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(act, delay)
  }
  const mouse = (event: PointerEvent) => !compact && event.pointerType === "mouse"
  const leave = (event: PointerEvent) => {
    if (!mouse(event)) return
    later(() => setOpened((last) => (last === "rest" ? null : last)), CLOSE_DELAY)
  }
  const stay = (event: PointerEvent) => {
    if (mouse(event)) clearTimeout(timer.current)
  }
  const keep = (event: { preventDefault: () => void }) => {
    event.preventDefault()
    clearTimeout(timer.current)
    how.current = "press"
    setOpened("press")
  }
  return {
    open: opened !== null,
    /** Whether a resting mouse, rather than a press, opened it. */
    rested: opened === "rest",
    onOpenChange: (open: boolean) => {
      clearTimeout(timer.current)
      if (open) how.current = "press"
      setOpened(open ? "press" : null)
    },
    trigger: {
      onPointerEnter: (event: PointerEvent) => {
        if (!mouse(event)) return
        clearTimeout(timer.current)
        if (opened) return
        later(() => {
          how.current = "rest"
          setOpened((last) => last ?? "rest")
        }, OPEN_DELAY)
      },
      onPointerLeave: leave,
      onPointerDown: (event: PointerEvent) => {
        if (opened !== "rest" || event.button !== 0) return
        kept.current = true
        keep(event)
      },
      onClick: (event: MouseEvent) => {
        if (kept.current) {
          kept.current = false
          event.preventDefault()
        } else if (opened === "rest") keep(event)
      },
    },
    content: {
      onPointerEnter: stay,
      onPointerLeave: leave,
      onCloseAutoFocus: (event: Event) => {
        if (how.current === "rest") event.preventDefault()
      },
    },
  }
}
