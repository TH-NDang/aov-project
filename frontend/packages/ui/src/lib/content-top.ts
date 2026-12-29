/**
 * Where switched content starts again. A list beside a detail, tabs pinned over a page or a pinned picker change what is
 * shown without leaving the page, so the scroll box keeps the place the reader had reached in what was shown before.
 * These helpers bring the start of the new content back under the top of its scroll box instead.
 */

const SCROLLS = /^(auto|scroll|overlay)$/

/** The box that scrolls `element`: its nearest ancestor that scrolls now, else the page. */
export function scrollBoxOf(element: Element): Element {
  const document = element.ownerDocument
  const view = document.defaultView
  const page = document.scrollingElement ?? document.documentElement
  for (let parent = element.parentElement; parent && view; parent = parent.parentElement) {
    if (parent === document.body || parent === document.documentElement) break
    // A box that only scrolls sideways reports `auto` for both directions; it does not count while nothing overflows.
    if (SCROLLS.test(view.getComputedStyle(parent).overflowY) && parent.scrollHeight > parent.clientHeight)
      return parent
  }
  return page
}

/** Whether `element` draws a box: something hidden or with `display: contents` cannot be measured. */
const shown = (element: Element) => element.getClientRects().length > 0

/**
 * How far the start of `content` lies above the top of its scroll box, in pixels; negative while it is still below. The top
 * is the scroll box's own edge, lowered by the content's `scroll-margin-top` (the Wiki's pinned header) and by the bar
 * `under` when that bar is pinned (sticky or fixed) and so stays over the content.
 */
export function pastTop(content: Element, under?: Element | null) {
  const { ownerDocument: document } = content
  const view = document.defaultView
  if (!view) return 0
  const box = scrollBoxOf(content)
  const page = box === document.scrollingElement || box === document.documentElement
  let line =
    (page ? 0 : box.getBoundingClientRect().top + box.clientTop) +
    (Number.parseFloat(view.getComputedStyle(content).scrollMarginTop) || 0)
  if (under && shown(under) && /^(sticky|fixed)$/.test(view.getComputedStyle(under).position))
    line = Math.max(line, under.getBoundingClientRect().bottom)
  return line - content.getBoundingClientRect().top
}

/**
 * Puts the start of `content` back at the top of its scroll box when the reader has scrolled past it. Content whose
 * start is still on screen, or below, stays where it is, so a switch made at the top of a page never moves it. Content
 * that scrolls by itself, such as a side panel, also goes back to its own top. Instant: an animated scroll over a page
 * that is being replaced would show the old content flying past.
 */
export function bringContentTop(content: Element, under?: Element | null) {
  const view = content.ownerDocument.defaultView
  if (!view || !shown(content)) return
  const style = view.getComputedStyle(content)
  if (SCROLLS.test(style.overflowY) && content.scrollTop > 0) content.scrollTo({ top: 0, behavior: "instant" })
  const past = pastTop(content, under)
  const box = scrollBoxOf(content)
  if (past > 1) box.scrollTo({ top: Math.max(0, box.scrollTop - past), behavior: "instant" })
}

/** The first element after `bar` that draws a box: the content a pinned bar stands over. */
export function contentAfter(bar: Element): Element | null {
  for (let next = bar.nextElementSibling; next; next = next.nextElementSibling) if (shown(next)) return next
  return null
}
