import type { KeyboardEvent } from "react"

/**
 * Enter goes to the next of a list's boxes and Shift Enter back, so a column is typed without leaving the keyboard.
 * From a box that is not one of them, the step starts at the one before it.
 */
export function stepOnEnter(event: KeyboardEvent<HTMLElement>, boxes: string) {
  const from = event.target as HTMLElement
  // Enter also ends a word being composed, as Thai and Chinese keyboards do.
  if (event.key !== "Enter" || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return
  if (!from.matches("input")) return
  event.preventDefault()
  const all = [...event.currentTarget.querySelectorAll<HTMLElement>(boxes)]
  const before = all.filter(
    (box) => box === from || box.compareDocumentPosition(from) & Node.DOCUMENT_POSITION_FOLLOWING,
  )
  const next = all[before.length - 1 + (event.shiftKey ? -1 : 1)]
  next?.focus()
  next?.scrollIntoView?.({ block: "nearest" })
}
