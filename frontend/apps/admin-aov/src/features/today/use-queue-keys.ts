import { useEffect, useRef, type RefObject } from "react"
import { useHotkeys } from "@/app/hotkeys"

/** Where a key belongs to what is being typed or chosen, not to the queue. */
const TYPING = "input:not([type=checkbox], [type=radio]), textarea, select, [contenteditable=true]"
const OVERLAY = "[role=dialog], [role=alertdialog], [role=menu], [role=listbox]"

export interface QueueKeys {
  /** Moves the open entry by so many places. */
  move: (by: number) => void
  tick?: () => void
  /** Takes the last step back; false when there is none. */
  undo: () => boolean
  /** The entries stand side by side: ↑ and ↓ move by a line, ← and → by one. */
  grid?: boolean
}

/** How many entries the first line of the list holds, so ↑ and ↓ move by a line of a grid. */
function perLine(list: HTMLElement | null) {
  const rows = [...(list?.children ?? [])] as HTMLElement[]
  const wrapped = rows.findIndex((row) => row.offsetTop !== rows[0]?.offsetTop)
  return Math.max(1, wrapped < 0 ? rows.length : wrapped)
}

/**
 * Goes through the queue without the mouse: arrows open the entry beside, Enter does its main step, X its other one,
 * Space ticks it and Ctrl Z takes the last step back. A focused button or link keeps its own Enter and Space, and a
 * choice its arrows.
 */
export function useQueueKeys(
  root: RefObject<HTMLElement | null>,
  list: RefObject<HTMLElement | null>,
  keys: QueueKeys,
) {
  const { enabled } = useHotkeys()
  const latest = useRef(keys)
  latest.current = keys

  useEffect(() => {
    if (!enabled) return
    const press = (step: "main" | "skip") => {
      const button = root.current?.querySelector<HTMLButtonElement>(`button[data-queue-${step}]:not(:disabled)`)
      button?.click()
      return !!button
    }
    const move = (by: number) => {
      latest.current.move(by)
      return true
    }
    const answer = (event: KeyboardEvent, target: HTMLElement) => {
      const { tick, undo, grid } = latest.current
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
      if (event.ctrlKey || event.metaKey) return key === "z" && !event.shiftKey && undo()

      const choosing = !!target.closest("[type=radio]")
      const onOpenRow = !!target.closest("[data-queue-row][aria-current]")
      const free = onOpenRow || choosing || !target.closest("a, button, summary")
      const line = grid && key.startsWith("Arrow") ? perLine(list.current) : 1
      if (choosing && (key.startsWith("Arrow") || key === " ")) return false
      if (key === "ArrowDown") return move(line)
      if (key === "ArrowUp") return move(-line)
      if (key === "ArrowRight" && grid) return move(1)
      if (key === "ArrowLeft" && grid) return move(-1)
      if (event.repeat) return false
      if (key === "Enter" && free) return press("main")
      if (key === "x") return press("skip")
      if (key === " " && free && tick) {
        tick()
        return true
      }
      return false
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : document.body
      if (event.defaultPrevented || event.altKey || target.closest(TYPING) || document.querySelector(OVERLAY)) return
      if (answer(event, target)) event.preventDefault()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [enabled, root, list])
}
