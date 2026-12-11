import "./scroll-fade.css"

/** How near an end counts as being at it, so rounding never leaves a faint fade there. */
const EDGE = 2

/**
 * Watches a box that scrolls up and down on its own, such as a sidebar, and marks whether more of it lies above or
 * below what shows: with the `wiki-scroll-fade` class that edge fades out instead of a scrollbar being drawn. Pass it
 * as the box's `ref`.
 */
export function scrollFade(box: HTMLElement | null) {
  if (!box) return
  let frame = 0
  const read = () => {
    frame = 0
    box.toggleAttribute("data-more-above", box.scrollTop > EDGE)
    box.toggleAttribute("data-more-below", box.scrollTop + box.clientHeight < box.scrollHeight - EDGE)
  }
  const schedule = () => {
    frame ||= requestAnimationFrame(read)
  }
  // The box keeps its height while what is inside it grows, so the rows it holds are watched too.
  const sizes = new ResizeObserver(schedule)
  const watchRows = () => {
    for (const row of box.children) sizes.observe(row)
  }
  const rows = new MutationObserver(() => {
    watchRows()
    schedule()
  })
  sizes.observe(box)
  watchRows()
  rows.observe(box, { childList: true })
  box.addEventListener("scroll", schedule, { passive: true })
  read()
  return () => {
    cancelAnimationFrame(frame)
    sizes.disconnect()
    rows.disconnect()
    box.removeEventListener("scroll", schedule)
  }
}
