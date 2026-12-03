import {
  useCallback,
  useEffect,
  useRef,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react"
import type { NavAreaKey } from "@/app/nav"
import { useAdminNav } from "./admin-nav"
import { headsInto, PEEK_AIM_DELAY, PEEK_CLOSE_DELAY, PEEK_OPEN_DELAY, type Point } from "./nav-model"

/** How many of the pointer's last places over the rail say which way it is going. */
const TRAIL = 3

const AREA = ".adm-rail-area"
const mouse = (event: { pointerType: string }) => event.pointerType === "mouse"
const at = (event: { clientX: number; clientY: number }): Point => ({ x: event.clientX, y: event.clientY })

/** Whether focus came from the keyboard; a click focuses the button too, and the click itself decides then. */
function keyboardFocus(element: Element) {
  try {
    return element.matches(":focus-visible")
  } catch {
    return true
  }
}

const isArea = (node: EventTarget | null) => node instanceof Element && !!node.closest(AREA)

export function railAreaButton(key: NavAreaKey) {
  return document.querySelector<HTMLButtonElement>(`${AREA}[data-area="${key}"]`)
}

/** The page link a reader arriving in the list lands on: the page being read, else the first. */
function landingLink(list: HTMLElement | null) {
  return list?.querySelector<HTMLElement>('a[aria-current="page"]') ?? list?.querySelector<HTMLElement>("a[href]")
}

export type RailPeek = ReturnType<typeof useRailPeek>

/**
 * Opens an area's pages as soon as the pointer rests on it or the keyboard reaches it, without a click: beside the rail
 * in the docked panel, or as the floating list. They stay while the pointer or focus is on the area or the list, and
 * close a moment after both leave, so crossing the gap between them never makes the list flicker. A pointer crossing
 * other areas on its way into the list does not swap it. A click keeps a floating list open until a click elsewhere;
 * touch has no hover, so a tap opens and a second tap closes, as before.
 */
export function useRailPeek() {
  const { panelOpen: docked, floating, setFloating, peek, setPeek, pick, shown } = useAdminNav()
  const open = docked ? peek : floating
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pinned = useRef(false)
  /** Where the pointer is: on an area, on the list, or elsewhere. */
  const over = useRef<NavAreaKey | "list" | null>(null)
  /** Whether focus is on an area or in the list. */
  const focused = useRef(false)
  /** Set while focus is put back on an area by this hook, which must not open it again. */
  const quiet = useRef(false)
  const trail = useRef<Point[]>([])
  const list = useRef<HTMLElement | null>(null)

  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (!floating) pinned.current = false
  }, [floating])

  const later = (action: () => void, delay: number) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(action, delay)
  }
  const show = (key: NavAreaKey) => {
    clearTimeout(timer.current)
    if (docked) setPeek(key)
    else setFloating(key)
  }
  const settle = () =>
    later(() => {
      if (over.current || focused.current) return
      if (docked) setPeek(null)
      else if (!pinned.current) setFloating(null)
    }, PEEK_CLOSE_DELAY)
  const aimingAtList = (to: Point) => {
    const from = trail.current[0]
    const box = list.current?.getBoundingClientRect()
    return !!(open && from && box && headsInto(from, to, box))
  }
  const enterList = () => {
    // Moving focus in after the list renders: Enter, Space or the right arrow on an area.
    setTimeout(() => landingLink(list.current)?.focus(), 0)
  }
  const backToArea = (key: NavAreaKey) => {
    quiet.current = true
    railAreaButton(key)?.focus()
    quiet.current = false
  }

  const area = (key: NavAreaKey) => ({
    "data-area": key,
    onPointerEnter: (event: PointerEvent<HTMLButtonElement>) => {
      if (!mouse(event)) return
      over.current = key
      if (open === key) clearTimeout(timer.current)
      else if (!open) later(() => over.current === key && show(key), PEEK_OPEN_DELAY)
      else if (aimingAtList(at(event))) later(() => over.current === key && show(key), PEEK_AIM_DELAY)
      else show(key)
    },
    onPointerMove: (event: PointerEvent<HTMLButtonElement>) => {
      if (!mouse(event) || !open || open === key || over.current !== key) return
      // While the pointer still heads into the list the area waits; once it stops or turns, the area opens.
      if (aimingAtList(at(event))) later(() => over.current === key && show(key), PEEK_AIM_DELAY)
      else show(key)
    },
    onPointerLeave: (event: PointerEvent<HTMLButtonElement>) => {
      if (!mouse(event)) return
      if (over.current === key) over.current = null
      settle()
    },
    onFocus: (event: FocusEvent<HTMLButtonElement>) => {
      focused.current = true
      if (!quiet.current && keyboardFocus(event.currentTarget)) show(key)
    },
    onBlur: (event: FocusEvent<HTMLButtonElement>) => {
      if (isArea(event.relatedTarget) || list.current?.contains(event.relatedTarget as Node | null)) return
      focused.current = false
      settle()
    },
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        const areas = [...(event.currentTarget.closest("nav")?.querySelectorAll<HTMLElement>(AREA) ?? [])]
        const step = event.key === "ArrowDown" ? 1 : -1
        const next = areas[(areas.indexOf(event.currentTarget) + step + areas.length) % areas.length]
        next?.focus()
        if (next?.dataset.area) show(next.dataset.area as NavAreaKey)
        event.preventDefault()
      } else if (event.key === "ArrowRight") {
        show(key)
        enterList()
        event.preventDefault()
      } else if (event.key === "Escape" && open) {
        pinned.current = false
        clearTimeout(timer.current)
        if (docked) setPeek(null)
        else setFloating(null)
        event.preventDefault()
      }
    },
    onClick: (event: MouseEvent<HTMLButtonElement>) => {
      clearTimeout(timer.current)
      const keyboard = event.detail === 0
      if (docked) pick(key)
      else if (floating === key && pinned.current) {
        pinned.current = false
        setFloating(null)
      } else {
        pinned.current = true
        setFloating(key)
        if (keyboard) enterList()
      }
    },
  })

  /** For the list the rail opens: the floating list, or the panel standing beside the rail. */
  const listProps = {
    ref: useCallback((element: HTMLElement | null) => {
      list.current = element
    }, []),
    onPointerEnter: (event: PointerEvent<HTMLElement>) => {
      if (!mouse(event)) return
      over.current = "list"
      clearTimeout(timer.current)
    },
    onPointerLeave: (event: PointerEvent<HTMLElement>) => {
      if (!mouse(event)) return
      if (over.current === "list") over.current = null
      settle()
    },
    onFocus: () => {
      focused.current = true
      clearTimeout(timer.current)
    },
    onBlur: (event: FocusEvent<HTMLElement>) => {
      if (isArea(event.relatedTarget) || list.current?.contains(event.relatedTarget as Node | null)) return
      focused.current = false
      settle()
    },
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      // Back to the area the list belongs to; a floating list answers Escape itself, in `escape`.
      if (event.key === "ArrowLeft" || (event.key === "Escape" && docked)) {
        backToArea(open ?? shown)
        event.preventDefault()
      }
    },
  }

  return {
    area,
    list: listProps,
    /** For the rail: remembers where the pointer has been, to tell which way it is heading. */
    rail: {
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (mouse(event)) trail.current = [...trail.current, at(event)].slice(-TRAIL)
      },
      onPointerLeave: () => {
        trail.current = []
      },
    },
    /** Escape in the floating list, before it closes: focus goes back to its area rather than to the page. */
    escape: () => {
      if (open) backToArea(open)
    },
    /** A floating list put away by a click or focus elsewhere. */
    dismiss: () => {
      pinned.current = false
      clearTimeout(timer.current)
      setFloating(null)
    },
  }
}
