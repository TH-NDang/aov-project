import { useEffect, useRef } from "react"
import { useLocation, useNavigate } from "react-router"

/** Whether a key press happened while the reader was already typing somewhere. */
function typingElsewhere(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  )
}

/**
 * Calls `onSearch` when the reader presses / anywhere outside a field, or Ctrl K (⌘ K on a Mac) anywhere: the two keys
 * that bring a reader into the Wiki's search from every page.
 */
export function useSearchShortcut(onSearch: () => void, enabled = true) {
  const latest = useRef(onSearch)
  useEffect(() => {
    latest.current = onSearch
  })
  useEffect(() => {
    if (!enabled) return
    const onKey = (event: KeyboardEvent) => {
      const slash =
        event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey && !typingElsewhere(event.target)
      const command = (event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "k"
      if (!slash && !command) return
      event.preventDefault()
      latest.current()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [enabled])
}

/**
 * The list pages that kept a search of their own in `?q=` before the header search took it over. Other pages may still
 * use `q` for a search of their own, such as the units of a mode's guide, and keep it.
 */
const FORMER_SEARCH_PAGES = /^\/(?:hero|skins|modes|terms|warehouse(?:\/[^/]+)?)\/?$/

/**
 * Hands over a search an address of a list page carries (`?q=`, as those pages kept their own search and as links
 * shared then still do), then takes it out of the address so the page reads as itself.
 */
export function useAddressSearch(onSearch: (search: string, path: string) => void, enabled = true) {
  const location = useLocation()
  const navigate = useNavigate()
  const latest = useRef(onSearch)
  useEffect(() => {
    latest.current = onSearch
  })
  const search =
    enabled && FORMER_SEARCH_PAGES.test(location.pathname) ? new URLSearchParams(location.search).get("q") : null
  useEffect(() => {
    if (search === null) return
    const params = new URLSearchParams(location.search)
    params.delete("q")
    const rest = params.toString()
    const path = `${location.pathname}${rest ? `?${rest}` : ""}${location.hash}`
    void navigate(path, { replace: true, state: location.state, preventScrollReset: true })
    if (search.trim()) latest.current(search.slice(0, 120), path)
  }, [search, location.pathname, location.search, location.hash, location.state, navigate])
}
