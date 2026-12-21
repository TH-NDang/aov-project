import { cloneElement, useCallback, useLayoutEffect, useRef, useState, type MouseEvent, type ReactElement } from "react"
import { useLocation } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"

/** A line that leads elsewhere (a link), as a sheet takes it over. */
type Line = ReactElement<{ onClick?: (event: MouseEvent<HTMLElement>) => void; "aria-haspopup"?: "dialog" }>

/**
 * What a page shows at a glance from the lines that lead elsewhere, in a sheet on a phone: the item shown, whether the
 * sheet is open, and the line that opened it, which takes the focus back once the sheet closes, so a reader goes on
 * from there. The sheet belongs to the compact layout, so a change of layout closes it, and it never comes back by
 * itself when the layout does. Going to another address closes it too: a way out of the card may lead to a page of the
 * same kind (another match from a match page), which keeps the page and its sheet mounted.
 */
export function useGlanceSheet<T>() {
  const compact = usePageLayout() === "compact"
  // The item stays in the sheet while it slides away.
  const [shown, setShown] = useState<T | null>(null)
  const [open, setOpen] = useState(false)
  const [layout, setLayout] = useState(compact)
  if (layout !== compact) {
    setLayout(compact)
    setOpen(false)
  }
  const { key } = useLocation()
  const [address, setAddress] = useState(key)
  if (address !== key) {
    setAddress(key)
    setOpen(false)
  }
  const opener = useRef<HTMLElement | null>(null)
  // The address the sheet opened at: once the reader has gone on to another one, focus stays where that page puts it.
  const openedAt = useRef(key)
  // Read when a line is opened, so the ways to open stay the same from one address to the next: every name of the page
  // takes them, and a new tab is a new address.
  const here = useRef(key)
  useLayoutEffect(() => {
    here.current = key
  }, [key])
  /** Opens `item` in the sheet; `from` is what opened it, where the focus goes back. */
  const show = useCallback((item: T, from: HTMLElement | null) => {
    opener.current = from
    openedAt.current = here.current
    setShown(item)
    setOpen(true)
  }, [])
  /** The line, made to open `item` in the sheet instead of following its link; a click with a key held follows it. */
  const opens = useCallback(
    (item: T, line: ReactElement) => {
      const own = (line as Line).props.onClick
      return cloneElement(line as Line, {
        "aria-haspopup": "dialog",
        onClick: (event: MouseEvent<HTMLElement>) => {
          own?.(event)
          if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
          event.preventDefault()
          show(item, event.currentTarget)
        },
      })
    },
    [show],
  )
  return {
    compact,
    shown,
    show,
    opens,
    close: () => setOpen(false),
    /** For the sheet itself. */
    root: { open, onOpenChange: setOpen },
    /** For the sheet's content. A line that has left the page, as a way out of the card leaves it, takes nothing. */
    content: {
      onCloseAutoFocus: (event: Event) => {
        event.preventDefault()
        if (openedAt.current === key) opener.current?.focus({ preventScroll: true })
      },
    },
  }
}
