import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react"
import { createPortal } from "react-dom"
import { ChevronLeft } from "lucide-react"
import { Slot } from "radix-ui"
import { cn } from "@aov/ui/lib/utils"
import { useLocaleText } from "@aov/ui/hooks/use-locale-text"
import "./sheet-pages.css"

/*
 * A sheet never opens over another sheet. What a row of a sheet opens (a list of choices, a menu, a card) takes the
 * sheet's place as a page of it, under a bar whose "‹" goes back to where the reader was. The sheet keeps its height
 * while a page is open, so the way back lands where it left, scrolled as it was.
 */

type Page = { id: string; title?: ReactNode; back: () => void }

type Host = {
  show: (page: Page) => void
  hide: (id: string) => void
  slots: Record<string, HTMLElement | null>
}

const SheetHost = createContext<Host | null>(null)

type PageRoot = { open: boolean; setOpen: (open: boolean) => void; trigger: RefObject<HTMLElement | null> }

const SheetPageRoot = createContext<PageRoot | null>(null)

/** Whether a sheet is open around this point, whose pages a nested sheet becomes. */
export const useSheetHost = () => useContext(SheetHost) !== null

/** The page this point belongs to, when a nested sheet was turned into a page of the sheet around it. */
export const useSheetPage = () => useContext(SheetPageRoot)

function setRef<T>(ref: Ref<T> | undefined, value: T) {
  if (typeof ref === "function") ref(value)
  else if (ref) ref.current = value
}

/** The top and bottom of the boxes a sheet shows in its flow, to keep that height while a page is open. */
function heightOf(main: HTMLElement) {
  let top = Infinity
  let bottom = -Infinity
  for (const child of main.children) {
    const style = getComputedStyle(child)
    if (style.position === "absolute" || style.position === "fixed" || style.display === "none") continue
    const box = child.getBoundingClientRect()
    top = Math.min(top, box.top)
    bottom = Math.max(bottom, box.bottom)
  }
  return bottom > top ? Math.round(bottom - top) : undefined
}

/**
 * The view of a sheet that its pages replace: wrap the sheet's heading and body in it. Nested sheets under it open as
 * its pages, the last one on top.
 */
export function SheetPages({ children }: { children: ReactNode }) {
  const [pages, setPages] = useState<Page[]>([])
  const [slots, setSlots] = useState<Record<string, HTMLElement | null>>({})
  const [height, setHeight] = useState<number>()
  const main = useRef<HTMLDivElement>(null)
  const count = useRef(0)
  const scrolled = useRef<[HTMLElement, number][]>([])
  const show = useCallback((page: Page) => {
    if (count.current === 0 && main.current) {
      scrolled.current = [...main.current.querySelectorAll<HTMLElement>("*")]
        .filter((box) => box.scrollTop > 0)
        .map((box) => [box, box.scrollTop])
      setHeight(heightOf(main.current))
    }
    setPages((current) => {
      const at = current.findIndex((open) => open.id === page.id)
      const next = at < 0 ? [...current, page] : current.map((open, index) => (index === at ? page : open))
      count.current = next.length
      return next
    })
  }, [])
  const hide = useCallback((id: string) => {
    setPages((current) => {
      const next = current.filter((page) => page.id !== id)
      count.current = next.length
      return next
    })
  }, [])
  const slot = useCallback((id: string, box: HTMLElement | null) => {
    setSlots((current) => (current[id] === box ? current : { ...current, [id]: box }))
  }, [])
  const host = useMemo(() => ({ show, hide, slots }), [show, hide, slots])
  const top = pages.at(-1)
  // Back on the sheet's own view, each box scrolls to where it was before the page hid it.
  useLayoutEffect(() => {
    if (top) return
    for (const [box, at] of scrolled.current) box.scrollTop = at
    scrolled.current = []
  }, [top])
  // Escape goes back one page rather than closing the whole sheet. The sheet listens on the document, so this asks first.
  useEffect(() => {
    if (!top) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.stopPropagation()
      event.preventDefault()
      top.back()
    }
    window.addEventListener("keydown", onKey, true)
    return () => window.removeEventListener("keydown", onKey, true)
  }, [top])
  return (
    <SheetHost.Provider value={host}>
      <div ref={main} className="public-sheet-main" hidden={!!top}>
        {children}
      </div>
      {pages.map((page) => (
        <PageView key={page.id} page={page} current={page === top} height={height} onSlot={slot} />
      ))}
    </SheetHost.Provider>
  )
}

function PageView({
  page,
  current,
  height,
  onSlot,
}: {
  page: Page
  current: boolean
  height?: number
  onSlot: (id: string, box: HTMLElement | null) => void
}) {
  const backLabel = useLocaleText()("Quay lại", "Back")
  const titleId = useId()
  const view = useRef<HTMLElement>(null)
  const slot = useCallback((box: HTMLDivElement | null) => onSlot(page.id, box), [onSlot, page.id])
  useEffect(() => {
    if (current) view.current?.focus({ preventScroll: true })
  }, [current])
  return (
    <section
      ref={view}
      className="public-sheet-page"
      hidden={!current}
      tabIndex={-1}
      aria-labelledby={titleId}
      style={height ? { minHeight: height } : undefined}
    >
      <div className="public-sheet-page-bar">
        <button type="button" className="public-sheet-back" aria-label={backLabel} onClick={page.back}>
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <h2 id={titleId} className="public-sheet-page-title">
          {page.title ?? backLabel}
        </h2>
      </div>
      <div ref={slot} className="public-sheet-page-body" />
    </section>
  )
}

/** A sheet of its own: what is inside it is no page of a sheet around it. */
export function NoSheetPage({ children }: { children?: ReactNode }) {
  return <SheetPageRoot.Provider value={null}>{children}</SheetPageRoot.Provider>
}

/** A nested sheet's root when it opens as a page: it keeps whether the page is open, and what opened it. */
export function SheetPageRootProvider({
  open: controlled,
  defaultOpen = false,
  onOpenChange,
  children,
}: {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children?: ReactNode
}) {
  const [local, setLocal] = useState(defaultOpen)
  const open = controlled ?? local
  const trigger = useRef<HTMLElement | null>(null)
  const change = useRef(onOpenChange)
  useLayoutEffect(() => {
    change.current = onOpenChange
  })
  const value = useMemo<PageRoot>(
    () => ({
      open,
      trigger,
      setOpen: (next) => {
        setLocal(next)
        change.current?.(next)
      },
    }),
    [open],
  )
  return <SheetPageRoot.Provider value={value}>{children}</SheetPageRoot.Provider>
}

/** What opens a page: a row of the sheet. */
export function SheetPageTrigger({
  asChild,
  onClick,
  ref,
  ...props
}: ComponentProps<"button"> & { asChild?: boolean }) {
  const page = useContext(SheetPageRoot)
  const Item = asChild ? Slot.Root : "button"
  return (
    <Item
      type={asChild ? undefined : "button"}
      aria-haspopup="dialog"
      aria-expanded={page?.open ?? false}
      data-state={page?.open ? "open" : "closed"}
      {...props}
      ref={(box: HTMLButtonElement | null) => {
        setRef(ref, box)
        if (page && box) page.trigger.current = box
      }}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        onClick?.(event)
        if (!event.defaultPrevented) page?.setOpen(true)
      }}
    />
  )
}

/** A button inside a page that goes back, as a close button of a sheet would close it. */
export function SheetPageClose({ asChild, onClick, ...props }: ComponentProps<"button"> & { asChild?: boolean }) {
  const page = useContext(SheetPageRoot)
  const Item = asChild ? Slot.Root : "button"
  return (
    <Item
      type={asChild ? undefined : "button"}
      {...props}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        onClick?.(event)
        if (!event.defaultPrevented) page?.setOpen(false)
      }}
    />
  )
}

type SheetContentProps = ComponentProps<"div"> & {
  title?: ReactNode
  /** Called once the page has closed; preventing it keeps the focus off the row that opened the page. */
  onCloseAutoFocus?: (event: Event) => void
  // What a sheet's content takes and a page has no use for.
  onOpenAutoFocus?: unknown
  onEscapeKeyDown?: unknown
  onPointerDownOutside?: unknown
  onInteractOutside?: unknown
  onFocusOutside?: unknown
  forceMount?: unknown
  asChild?: unknown
  handle?: unknown
  overlayClassName?: unknown
}

/** A nested sheet's content as a page: drawn in the page the sheet around it shows for it, while it is open. */
export function SheetPageContent({
  title,
  className,
  children,
  onCloseAutoFocus,
  onOpenAutoFocus: _openFocus,
  onEscapeKeyDown: _escape,
  onPointerDownOutside: _pointerOutside,
  onInteractOutside: _interactOutside,
  onFocusOutside: _focusOutside,
  forceMount: _forceMount,
  asChild: _asChild,
  handle: _handle,
  overlayClassName: _overlay,
  ...props
}: SheetContentProps) {
  const host = useContext(SheetHost)
  const page = useContext(SheetPageRoot)
  const id = useId()
  const open = !!page?.open
  const latest = useRef({ page, onCloseAutoFocus })
  useLayoutEffect(() => {
    latest.current = { page, onCloseAutoFocus }
  })
  const back = useCallback(() => latest.current.page?.setOpen(false), [])
  useLayoutEffect(() => {
    if (open) host?.show({ id, title, back })
  }, [host, id, open, title, back])
  useLayoutEffect(() => {
    if (!open || !host) return
    return () => host.hide(id)
  }, [host, id, open])
  // Once the page has gone, the focus goes back to the row that opened it, on the sheet's view again.
  const wasOpen = useRef(false)
  useEffect(() => {
    if (open) {
      wasOpen.current = true
      return
    }
    if (!wasOpen.current) return
    wasOpen.current = false
    const frame = requestAnimationFrame(() => {
      const event = new Event("closeAutoFocus", { cancelable: true })
      latest.current.onCloseAutoFocus?.(event)
      if (!event.defaultPrevented) latest.current.page?.trigger.current?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [open])
  const slot = host?.slots[id]
  if (!open || !slot) return null
  return createPortal(
    <div {...props} data-sheet-page="" className={cn(className, "public-sheet-page-content")}>
      {children}
    </div>,
    slot,
  )
}
