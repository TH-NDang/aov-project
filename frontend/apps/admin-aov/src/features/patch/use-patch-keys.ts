import { useEffect, useRef } from "react"
import { pageHasKeys, useHotkeys } from "@/app/hotkeys"

/**
 * Goes through the heroes of a patch without the mouse: Ctrl Enter saves the open one and goes on, also while typing;
 * ↑ and ↓ open the hero beside when no field has the focus.
 */
export function usePatchKeys(keys: { submit?: () => void; move: (by: number) => void }) {
  const { enabled } = useHotkeys()
  const latest = useRef(keys)
  latest.current = keys

  useEffect(() => {
    if (!enabled) return
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : document.body
      if (event.defaultPrevented || event.altKey || event.shiftKey || event.isComposing) return
      const { submit, move } = latest.current
      if (event.ctrlKey || event.metaKey) {
        // A dialog over the page has a main button of its own.
        if (event.key !== "Enter" || event.repeat || !submit || document.querySelector("[role=dialog]")) return
        event.preventDefault()
        submit()
        return
      }
      const by = { ArrowDown: 1, ArrowUp: -1 }[event.key]
      if (!by || !pageHasKeys(target) || target.closest("[type=radio]")) return
      event.preventDefault()
      move(by)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [enabled])
}
