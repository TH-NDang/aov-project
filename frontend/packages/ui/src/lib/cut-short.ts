/**
 * Whether a part marked `data-cut` inside the element, or the element itself, is cut short to fit: an ellipsis, lines
 * left out, or the whole part left out, as the words of a button that shows only its icon where room is short. A tip
 * that gives a whole name opens only then, so a name that shows whole needs none.
 */
export function isCutShort(element: Element | null) {
  if (!element) return false
  const parts = [element, ...element.querySelectorAll("[data-cut]")].filter((part) => part.hasAttribute("data-cut"))
  return parts.some(
    (part) =>
      part.getClientRects().length === 0 ||
      part.scrollWidth > part.clientWidth + 1 ||
      part.scrollHeight > part.clientHeight + 1,
  )
}
