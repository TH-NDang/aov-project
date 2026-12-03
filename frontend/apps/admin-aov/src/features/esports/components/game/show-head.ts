/**
 * Scrolls what holds a long form until its head is in sight, when the form opened above where the reader was looking.
 * Wide, the body of the dock scrolls; on a phone the page does, under the video that stays at its top.
 */
export function showHead(node: HTMLElement) {
  const body = node.closest<HTMLElement>(".esp-body")
  if (body && body.scrollHeight > body.clientHeight) {
    const above = body.getBoundingClientRect().top - node.getBoundingClientRect().top
    if (above > 0) body.scrollTop -= above
    return
  }
  const watch = node.closest(".esp-desk")?.querySelector<HTMLElement>(".esp-watch")
  const pinned = watch && getComputedStyle(watch).position === "sticky" ? watch : null
  if (node.getBoundingClientRect().top >= (pinned?.getBoundingClientRect().bottom ?? 0)) return
  node.style.scrollMarginTop = `${pinned?.offsetHeight ?? 0}px`
  node.scrollIntoView?.({ block: "start" })
  node.style.scrollMarginTop = ""
}
