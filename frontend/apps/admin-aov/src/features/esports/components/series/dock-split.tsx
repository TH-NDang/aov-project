import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react"

const KEY = "esports:studio:dock"
/** How much of the desk the dock may take, in percent of its width; the stylesheet keeps it usable in pixels. */
const MIN = 25
const MAX = 65
const STEP = 2

const within = (share: number) => Math.min(MAX, Math.max(MIN, Math.round(share * 10) / 10))

function savedShare(): number | null {
  try {
    const value = Number.parseFloat(localStorage.getItem(KEY) ?? "")
    return Number.isFinite(value) ? within(value) : null
  } catch {
    return null
  }
}

function keepShare(share: number | null) {
  try {
    if (share === null) localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, String(share))
  } catch {
    // Without storage the dock starts from its own width next time.
  }
}

/**
 * The edge between the video and the dock while recording: dragged, it gives one what the other leaves; pressed twice it
 * goes back to where it was. The width is the desk's own and stays in this browser.
 */
export function DockSplit() {
  const handle = useRef<HTMLDivElement>(null)
  const [share, setShare] = useState(savedShare)
  /** Where the edge is dragged to, before it is let go of. */
  const dragged = useRef<number | null>(null)

  const desk = () => handle.current?.parentElement ?? null
  const draw = (value: number | null) => {
    if (value === null) desk()?.style.removeProperty("--split")
    else desk()?.style.setProperty("--split", `${value}cqw`)
  }
  useLayoutEffect(() => {
    const own = handle.current?.parentElement
    if (share === null) own?.style.removeProperty("--split")
    else own?.style.setProperty("--split", `${share}cqw`)
    return () => {
      own?.style.removeProperty("--split")
    }
  }, [share])

  /** The share the dock has now, whoever set it. */
  const shown = () => {
    const whole = desk()?.getBoundingClientRect()
    const edge = handle.current?.getBoundingClientRect()
    if (!whole?.width || !edge) return share ?? MIN
    return within(((whole.right - (edge.left + edge.width / 2)) / whole.width) * 100)
  }
  const set = (value: number | null) => {
    keepShare(value)
    setShare(value)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: STEP, ArrowRight: -STEP }[event.key]
    if (!step && event.key !== "Enter") return
    event.preventDefault()
    // The arrows move the edge and not the video.
    event.stopPropagation()
    set(step ? within(shown() + step) : null)
  }

  return (
    <div
      ref={handle}
      role="separator"
      aria-orientation="vertical"
      aria-label="Bề rộng khung ghi"
      aria-valuemin={MIN}
      aria-valuemax={MAX}
      aria-valuenow={share ?? undefined}
      tabIndex={0}
      title="Kéo để đổi bề rộng khung ghi, bấm đúp để về như cũ"
      className="esp-split"
      onKeyDown={onKeyDown}
      onDoubleClick={() => set(null)}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.preventDefault()
        event.currentTarget.setPointerCapture?.(event.pointerId)
        dragged.current = shown()
        desk()?.setAttribute("data-splitting", "")
      }}
      onPointerMove={(event) => {
        const whole = desk()?.getBoundingClientRect()
        if (dragged.current === null || !whole?.width) return
        dragged.current = within(((whole.right - event.clientX) / whole.width) * 100)
        draw(dragged.current)
      }}
      onLostPointerCapture={() => {
        desk()?.removeAttribute("data-splitting")
        const value = dragged.current
        dragged.current = null
        // A press that moved nothing, such as the first of two, keeps the width as it was.
        if (value !== null && desk()?.style.getPropertyValue("--split") === `${value}cqw`) set(value)
      }}
    />
  )
}
