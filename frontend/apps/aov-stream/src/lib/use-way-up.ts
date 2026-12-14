import { useEffect } from "react"
import { useLocation, useNavigate, useNavigationType } from "react-router"
import { pathOf, storedTrail } from "@aov/ui/lib/page-trail"
import { holdsPlace } from "./page-steps"

const trail = storedTrail("stream-trail")

/** Writes down the page of each entry of the history as the reader comes to it, for the way back up to it. */
export function useTrail() {
  const location = useLocation()
  const action = useNavigationType()
  useEffect(() => {
    trail.visit(location.pathname + location.search, action === "PUSH")
  }, [location, action])
}

/**
 * The way to a page above the one in view, by its address: back through the history where the reader came down from it
 * in this visit, so that it stands as they left it, on the part they had open and scrolled where they were; null where
 * they did not, and a link opens it anew. Within the page in view, as from a hero of the statistics up to them, it is
 * the part of the page the address names that the reader came down from.
 */
export function useWayUp() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return (to: string) => {
    const within = pathOf(to) === pathname
    const step = trail.stepBackTo(within ? (address) => holdsPlace(address, to) : to)
    return step == null ? null : () => void navigate(step)
  }
}

/**
 * The way back to the entry just before the one in view where `came` says the reader came from it, as Back would go;
 * null where they came from elsewhere or the visit began here.
 */
export function useWayBack() {
  const navigate = useNavigate()
  return (came: (address: string) => boolean) => {
    const address = trail.before()
    return address !== null && came(address) ? () => void navigate(-1) : null
  }
}
