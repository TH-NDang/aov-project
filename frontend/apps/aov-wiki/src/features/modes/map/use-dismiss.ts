import { useEffect, useRef } from "react"

/**
 * Closes what lies over the board on Escape and on a press anywhere but in the places named by `keeps`, which answer a
 * press themselves.
 */
export function useDismiss(open: boolean, keeps: string, onDismiss: () => void) {
  const dismiss = useRef(onDismiss)
  useEffect(() => {
    dismiss.current = onDismiss
  })
  useEffect(() => {
    if (!open) return
    const stop = new AbortController()
    const { signal } = stop
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape" && !event.defaultPrevented) dismiss.current()
      },
      { signal },
    )
    document.addEventListener(
      "click",
      ({ target }) => {
        if (target instanceof Element && !target.closest(keeps)) dismiss.current()
      },
      { signal },
    )
    return () => stop.abort()
  }, [open, keeps])
}
