import { useEffect, useRef, type RefObject } from "react"
import { useFormKeys } from "./use-form-keys"

/**
 * Ctrl Enter saves a sheet that is typed into. What was saved leaves the list with the box that had the focus, so
 * someone at the keyboard goes on from the first box left.
 */
export function useSaveKeys(
  { ready, saving, save }: { ready: boolean; saving: boolean; save: () => void },
  pane: RefObject<HTMLElement | null>,
  boxes: string,
) {
  const byKeys = useRef(false)
  useFormKeys({
    submit: () => {
      byKeys.current = ready
      save()
    },
  })
  useEffect(() => {
    if (saving || !byKeys.current) return
    byKeys.current = false
    pane.current?.querySelector<HTMLElement>(boxes)?.focus()
  }, [saving, pane, boxes])
}
