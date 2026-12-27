import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import type { Reaction } from "@aov/community-contracts"
import { REACTIONS, reactionEmoji, reactionLabels } from "@aov/community-contracts/reactions"
import { useStreamLocale } from "../../../components/stream-locale"
import { pressed, topReactions, type ReactionState } from "../model/reactions"
import { Tip } from "../../../components/stream-tip"
import "./reaction-picker.css"

const HOVER_MS = 180
const HOLD_MS = 420
const LEAVE_MS = 320
const MOVE_PX = 10

/**
 * A reaction button with the bar of six faces. A plain press gives a like or takes back what the reader gave. With a
 * mouse, resting on the button opens the bar above it; on a touch screen, holding it does, and a tap on a face picks
 * it. From the keyboard, the up arrow opens the bar, the side arrows move along it and Escape closes it. The bar opens
 * below the button when there is no room above, and stays inside the window. `guard` runs a pick, asking a guest to
 * sign in first. `align` keeps the bar's edge on the button's start or end.
 */
export function ReactionPicker({
  current,
  onReact,
  guard,
  align,
  className,
  label,
  disabled,
  children,
}: {
  current: Reaction | null
  onReact: (next: Reaction | null) => void
  guard: (run: () => void) => void
  align: "start" | "end"
  className: string
  label: string
  disabled?: boolean
  children: ReactNode
}) {
  const { text } = useStreamLocale()
  const [open, setOpen] = useState<null | "above" | "below">(null)
  const [shift, setShift] = useState(0)
  const box = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const held = useRef<{ x: number; y: number; done: boolean } | null>(null)

  const stop = () => window.clearTimeout(timer.current)
  const later = (run: () => void, ms: number) => {
    stop()
    timer.current = window.setTimeout(run, ms)
  }
  const show = (focus = false) => {
    stop()
    const button = trigger.current
    if (!button) return
    const top = button.getBoundingClientRect().top
    setShift(0)
    setOpen(top - Math.max(scrollerTop(button), 0) > 72 && top > 132 ? "above" : "below")
    if (focus)
      requestAnimationFrame(() => bar.current?.querySelector<HTMLButtonElement>("[data-current], button")?.focus())
  }
  const close = (refocus = false) => {
    stop()
    setOpen(null)
    if (refocus) trigger.current?.focus()
  }
  const pick = (next: Reaction | null) => {
    close()
    guard(() => onReact(next))
  }

  useEffect(() => {
    const pending = timer
    return () => window.clearTimeout(pending.current)
  }, [])
  // A press anywhere else closes the bar.
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (box.current?.contains(event.target as Node)) return
      window.clearTimeout(timer.current)
      setOpen(null)
    }
    document.addEventListener("pointerdown", outside, true)
    return () => document.removeEventListener("pointerdown", outside, true)
  }, [open])
  // The bar keeps 8px from both edges of the window.
  useLayoutEffect(() => {
    if (!open || !bar.current) return
    const { left, right } = bar.current.getBoundingClientRect()
    const room = document.documentElement.clientWidth - 8
    setShift(right > room ? room - right : left < 8 ? 8 - left : 0)
  }, [open])

  return (
    <span
      ref={box}
      className="cp-react"
      onPointerEnter={(event) => event.pointerType === "mouse" && !disabled && later(() => show(), open ? 0 : HOVER_MS)}
      onPointerLeave={(event) => event.pointerType === "mouse" && later(() => close(), LEAVE_MS)}
      onBlur={(event) => {
        if (open && !box.current?.contains(event.relatedTarget as Node | null)) close()
      }}
    >
      <button
        ref={trigger}
        type="button"
        className={className}
        data-reaction={current ?? undefined}
        aria-pressed={current !== null}
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={open !== null}
        disabled={disabled}
        onPointerDown={(event) => {
          if (event.pointerType === "mouse") return
          held.current = { x: event.clientX, y: event.clientY, done: false }
          later(() => {
            if (held.current) held.current.done = true
            navigator.vibrate?.(8)
            show()
          }, HOLD_MS)
        }}
        onPointerMove={(event) => {
          const start = held.current
          if (start && !start.done && Math.hypot(event.clientX - start.x, event.clientY - start.y) > MOVE_PX) stop()
        }}
        onPointerUp={() => !held.current?.done && stop()}
        onPointerCancel={() => stop()}
        onContextMenu={(event) => event.preventDefault()}
        onClick={() => {
          // The press that opened the bar by holding is not also a like.
          if (held.current?.done) {
            held.current = null
            return
          }
          held.current = null
          pick(pressed(current))
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowUp" && !open) {
            event.preventDefault()
            show(true)
          }
        }}
      >
        {children}
      </button>
      {open && (
        <div
          ref={bar}
          className="cp-react-bar"
          data-side={open}
          data-align={align}
          role="toolbar"
          aria-label={text("Chọn biểu cảm", "Choose a reaction")}
          style={{ "--react-shift": `${shift}px` } as CSSProperties}
          onKeyDown={(event) => {
            const faces = [...(bar.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])]
            const at = faces.indexOf(document.activeElement as HTMLButtonElement)
            if (event.key === "Escape") {
              event.preventDefault()
              event.stopPropagation()
              close(true)
            } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
              event.preventDefault()
              const step = event.key === "ArrowRight" ? 1 : -1
              faces[(at + step + faces.length) % faces.length]?.focus()
            }
          }}
        >
          {REACTIONS.map((kind, index) => (
            <button
              key={kind}
              type="button"
              className="cp-react-face"
              data-current={kind === current || undefined}
              data-label={text(...reactionLabels[kind])}
              aria-label={text(...reactionLabels[kind])}
              aria-pressed={kind === current}
              style={{ "--face-index": index } as CSSProperties}
              onClick={() => pick(kind === current ? null : kind)}
            >
              <span aria-hidden="true">{reactionEmoji[kind]}</span>
            </button>
          ))}
        </div>
      )}
    </span>
  )
}

/** The top of the nearest box that scrolls around `element`, where a bar above it would be cut off. */
function scrollerTop(element: HTMLElement) {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY
    if (overflow === "auto" || overflow === "scroll") return node.getBoundingClientRect().top
  }
  return 0
}

/** The faces given most to a post or a comment, side by side, with the total after them. */
export function ReactionSummary({
  state,
  className,
  limit = 3,
}: {
  state: ReactionState
  className?: string
  /** How many faces to show at most; a comment's row has room for two. */
  limit?: number
}) {
  const { text, languageTag } = useStreamLocale()
  const faces = topReactions(state, limit)
  if (!state.likes) return null
  const words = faces
    .map((kind) => `${state.reactions[kind] ?? state.likes} ${text(...reactionLabels[kind])}`)
    .join(", ")
  return (
    <Tip label={words}>
      <span className={className ? `cp-react-summary ${className}` : "cp-react-summary"}>
        <span className="cp-react-stack" aria-hidden="true">
          {faces.map((kind) => (
            <span key={kind}>{reactionEmoji[kind]}</span>
          ))}
        </span>
        <span className="sr-only">{words}</span>
        <span aria-hidden="true">{state.likes.toLocaleString(languageTag)}</span>
      </span>
    </Tip>
  )
}

/** The reader's own reaction as the button shows it: its face and its name, or the plain like. */
export function ReactionLabel({
  current,
  icon,
  small = false,
}: {
  current: Reaction | null
  icon?: ReactNode
  /** In a comment's row of words, where the face stays the size of the letters. */
  small?: boolean
}) {
  const { text } = useStreamLocale()
  return (
    <>
      {current ? (
        <span className="cp-react-mine" data-small={small || undefined}>
          {reactionEmoji[current]}
        </span>
      ) : (
        icon
      )}
      <span>{text(...reactionLabels[current ?? "LIKE"])}</span>
    </>
  )
}
