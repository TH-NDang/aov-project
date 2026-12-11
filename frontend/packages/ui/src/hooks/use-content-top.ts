import { useLayoutEffect, useRef, type RefObject } from "react"
import { bringContentTop, contentAfter } from "../lib/content-top"

/**
 * Where the content of `ref` starts: at the element itself (a detail beside a list, a panel that scrolls by itself),
 * or, with `"after"`, at what follows it, `ref` being the bar pinned over the content (tabs, a picker).
 */
export type ContentStart = "start" | "after"

/**
 * Opens switched content at its top. `shows` names what the content shows (the hero, tab or entry chosen); when it
 * changes, the start of the content comes back under the top of its scroll box if the reader had scrolled past it,
 * before the new content is painted. The first render, other updates and a list beside the content keep their scroll.
 */
export function useContentTop(
  ref: RefObject<HTMLElement | null>,
  shows: string | number | null | undefined,
  start: ContentStart = "start",
) {
  const shown = useRef(shows)
  useLayoutEffect(() => {
    if (shown.current === shows) return
    shown.current = shows
    const element = ref.current
    if (!element) return
    if (start === "start") bringContentTop(element)
    else {
      const content = contentAfter(element)
      if (content) bringContentTop(content, element)
    }
  }, [ref, shows, start])
}
