import { useContext, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react"
import { PopoverBoundary } from "@aov/ui/components/popover"

/** A sheet pulled down this far is let go of. */
const LET_GO = 64

/**
 * The catalogue of a small screen: a sheet over what is left under the video, which stays in sight. A press of its
 * handle, a pull down or Escape closes it.
 */
export function CatalogueSheet({
  label,
  heading,
  onClose,
  children,
}: {
  label: string
  /** At the end of the sheet's title line. */
  heading?: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const room = useContext(PopoverBoundary)
  const [top, setTop] = useState(0)
  // Where a pull of the handle started, and whether it moved the sheet, which its click then does not close.
  const pull = useRef<{ y: number; by: number } | null>(null)
  const pulled = useRef(false)
  useLayoutEffect(() => {
    const place = () => {
      // Under the video, but never so low that the sheet holds less than half of the screen.
      const under = room?.getBoundingClientRect().top ?? 0
      setTop(Math.round(Math.min(Math.max(under, 48), window.innerHeight * 0.5)))
    }
    place()
    window.addEventListener("resize", place)
    return () => window.removeEventListener("resize", place)
  }, [room])
  const move = (by: number) => {
    if (box.current) box.current.style.transform = by ? `translateY(${by}px)` : ""
  }
  const hold = (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture?.(event.pointerId)
    pull.current = { y: event.clientY, by: 0 }
  }
  const drag = (event: PointerEvent<HTMLButtonElement>) => {
    if (!pull.current) return
    pull.current.by = Math.max(0, event.clientY - pull.current.y)
    move(pull.current.by)
  }
  const release = () => {
    const by = pull.current?.by ?? 0
    pull.current = null
    pulled.current = by > 4
    if (by > LET_GO) return onClose()
    move(0)
  }
  return (
    <div
      ref={box}
      role="group"
      aria-label={label}
      data-sheet
      style={{ top }}
      className="fixed inset-x-0 bottom-0 z-40 flex flex-col overflow-hidden rounded-t-2xl border-t bg-popover shadow-[0_-12px_32px_rgb(0_0_0/0.35)]"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return
        event.stopPropagation()
        onClose()
      }}
    >
      <button
        type="button"
        aria-label="Đóng danh mục"
        className="flex h-6 w-full shrink-0 touch-none items-center justify-center"
        onPointerDown={hold}
        onPointerMove={drag}
        onPointerUp={release}
        onPointerCancel={release}
        onClick={() => {
          if (pulled.current) pulled.current = false
          else onClose()
        }}
      >
        <span className="h-1 w-10 rounded-full bg-muted-foreground/40" aria-hidden="true" />
      </button>
      <div className="flex min-h-7 shrink-0 items-center gap-2 px-3 pb-1">
        <span className="text-sm font-semibold">{label}</span>
        {heading}
      </div>
      {children}
    </div>
  )
}
