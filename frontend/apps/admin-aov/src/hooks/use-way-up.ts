import { useEffect, type MouseEvent } from "react"
import { useLocation, useNavigate, useNavigationType } from "react-router"
import { storedTrail } from "@aov/ui/lib/page-trail"

const trail = storedTrail("aov-admin:trail:v1")

/** Writes down the page of each entry of the history as the admin comes to it, for the way back up to it. */
export function useTrail() {
  const location = useLocation()
  const action = useNavigationType()
  useEffect(() => {
    trail.visit(location.pathname, action === "PUSH")
  }, [location, action])
}

/**
 * The click of a page's way back to the page above it (a hero's list, a mode, the tournaments): back through the history
 * when the admin came down from that page in this tab, so the list stands as they left it, with its search, filters and
 * the row they had scrolled to; otherwise the link opens it. A click that opens a new tab, or one `before` declines (an
 * unsaved edit), is left alone.
 */
export function useWayUp() {
  const navigate = useNavigate()
  return (to: string, before?: (event: MouseEvent<HTMLAnchorElement>) => void) =>
    (event: MouseEvent<HTMLAnchorElement>) => {
      before?.(event)
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return
      const step = trail.stepBackTo(to)
      if (step == null) return
      event.preventDefault()
      void navigate(step)
    }
}
