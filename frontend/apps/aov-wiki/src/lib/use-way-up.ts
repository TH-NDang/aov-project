import { useEffect } from "react"
import { useLocation, useNavigate, useNavigationType } from "react-router"
import { storedTrail } from "@aov/ui/lib/page-trail"

const trail = storedTrail("aov-wiki:trail:v1")

/** Writes down the page of each entry of the history as the reader comes to it, for the way back up to it. */
export function useTrail() {
  const location = useLocation()
  const action = useNavigationType()
  useEffect(() => {
    trail.visit(location.pathname, action === "PUSH")
  }, [location, action])
}

/**
 * Follows a link up to a page above the one in view: back through the history when the reader came down from that page
 * in this visit, so it stands as they left it, with its filters and where it was scrolled. Returns false, leaving the
 * link to open the page anew, when they did not.
 */
export function useWayUp() {
  const navigate = useNavigate()
  return (address: string) => {
    const step = trail.stepBackTo(address)
    if (step == null) return false
    void navigate(step)
    return true
  }
}
