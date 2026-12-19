/**
 * The line a bar pinned under the header sticks at while the header shows. While the compact header is tucked away
 * (wiki-header.tsx) the bar sticks higher, at the top of the screen; a bar marked pinned from this line then takes its
 * backing a little early, never late, so the page never scrolls under a bar left clear.
 */
export function pinnedLine(bar: Element) {
  const view = bar.ownerDocument.defaultView
  if (!view) return 0
  const own = Number.parseFloat(view.getComputedStyle(bar).top) || 0
  const root = view.getComputedStyle(bar.ownerDocument.documentElement)
  return Math.max(own, Number.parseFloat(root.getPropertyValue("--wiki-header-height")) || 0)
}
