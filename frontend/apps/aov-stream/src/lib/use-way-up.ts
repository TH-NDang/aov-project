import { useEffect } from "react"
import { useLocation, useNavigate, useNavigationType } from "react-router"
import { storedTrail } from "@aov/ui/lib/page-trail"

const trail = storedTrail("stream-trail")

/** Writes down the page of each entry of the history as the reader comes to it, for the way back up to it. */
export function useTrail() {
  const location = useLocation()
  const action = useNavigationType()
  useEffect(() => {
    trail.visit(location.pathname, action === "PUSH")
  }, [location, action])
}

/**
 * The way to a page above the one in view, by its path: back through the history where the reader came down from it in
 * this visit, so that it stands as they left it, on the part they had open and scrolled where they were; null where they
 * did not, and a link opens it anew.
 */
export function useWayUp() {
  const navigate = useNavigate()
  return (pathname: string) => {
    const step = trail.stepBackTo(pathname)
    return step == null ? null : () => void navigate(step)
  }
}
