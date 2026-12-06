import { useCallback } from "react"

/** Says on a box that scrolls whether more of it stands above and below, for the fades of its sheet. */
export function useEdges<T extends HTMLElement>() {
  return useCallback((box: T | null) => {
    if (!box) return
    const read = () => {
      const { scrollTop, scrollHeight, clientHeight } = box
      box.toggleAttribute("data-above", scrollTop > 2)
      box.toggleAttribute("data-below", scrollHeight - clientHeight - scrollTop > 2)
    }
    read()
    box.addEventListener("scroll", read, { passive: true })
    const size = new ResizeObserver(read)
    size.observe(box)
    const rows = new MutationObserver(read)
    rows.observe(box, { childList: true, subtree: true })
    return () => {
      box.removeEventListener("scroll", read)
      size.disconnect()
      rows.disconnect()
    }
  }, [])
}
