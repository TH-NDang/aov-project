import { useCallback, useState } from "react"

/** How far below the window what comes next is asked for. */
const AHEAD = "600px 0px"

/** Whether the reader has come near an element; it stays near from then on. */
export function useNear<T extends HTMLElement>() {
  const [near, setNear] = useState(typeof IntersectionObserver === "undefined")
  const place = useCallback((element: T | null) => {
    if (!element || typeof IntersectionObserver === "undefined") return
    const watch = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setNear(true)
      },
      { rootMargin: AHEAD },
    )
    watch.observe(element)
    return () => watch.disconnect()
  }, [])
  return { place, near }
}
