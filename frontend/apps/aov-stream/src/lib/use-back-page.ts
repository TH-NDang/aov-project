import { useEffect } from "react"
import { useLocation } from "react-router"
import { entryIndex } from "./page-history.ts"
import { nameMemory, pageName } from "./page-steps.ts"

const STORED = "stream-page-names"

/** The names of this tab's pages; a browser that keeps nothing starts each visit without them. */
function stored() {
  try {
    return sessionStorage.getItem(STORED)
  } catch {
    return null
  }
}

const memory = nameMemory(typeof window === "undefined" ? null : stored())

/**
 * Writes down the name of the page in view under its entry of the history, as its title tells it and as that changes,
 * for the way back to it from the next page. `home` names the feed, whose title is the site's own.
 */
export function useNamedPages(home: string) {
  const location = useLocation()
  useEffect(() => {
    const write = () => {
      const name = pageName(document.title, home)
      if (!name) return
      memory.remember(entryIndex(), name)
      try {
        sessionStorage.setItem(STORED, memory.save())
      } catch {
        // The way back then says only that it goes back.
      }
    }
    write()
    const watch = new MutationObserver(write)
    watch.observe(document.head, { childList: true, subtree: true, characterData: true })
    return () => watch.disconnect()
  }, [location, home])
}

/**
 * The page before the one in view, when this visit has one: the one Back leads to, by the name it was read under, or
 * null where that was not written down. The first page of a visit has none.
 */
export function useBackPage(): { name: string | null } | null {
  // Each step draws the way back anew.
  useLocation()
  const index = entryIndex()
  return index > 0 ? { name: memory.recall(index - 1) } : null
}
