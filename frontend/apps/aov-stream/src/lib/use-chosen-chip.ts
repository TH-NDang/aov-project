import { useEffect, useRef } from "react"

/**
 * Brings the chosen chip of a row that scrolls sideways into view when the choice changes, as it does when a link
 * opens the row already on a later chip. Only the row moves; the page stays where it is.
 */
export function useChosenChipInView<T extends HTMLElement = HTMLDivElement>(choice: string) {
  const row = useRef<T>(null)
  useEffect(() => {
    const box = row.current
    const chosen = box?.querySelector<HTMLElement>('[aria-pressed="true"], [aria-current], [aria-selected="true"]')
    if (!box || !chosen) return
    const offset = chosen.getBoundingClientRect().left - box.getBoundingClientRect().left + box.scrollLeft
    box.scrollLeft = offset - (box.clientWidth - chosen.offsetWidth) / 2
  }, [choice])
  return row
}
