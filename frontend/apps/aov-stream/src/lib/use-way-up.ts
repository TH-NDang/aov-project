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
 * The way out of the page in view to the one read before it, past the tabs opened on it, which stands as the reader left
 * it; null where the visit began on this page.
 */
export function useWayOut() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return () => {
    const step = trail.stepBackTo((address) => pathOf(address) !== pathname)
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

/**
 * The way back to the entry where `came` says the reader stood before what is in view, through the entries just before
 * it that `passes` lets by, as many steps of Back at once; null where the history does not lead there that way.
 */
export function useWayBackThrough() {
  const navigate = useNavigate()
  return (came: (address: string) => boolean, passes: (address: string) => boolean) => {
    for (let steps = 1; steps <= 12; steps++) {
      const address = trail.before(steps)
      if (address === null) return null
      if (came(address)) return () => void navigate(-steps)
      if (!passes(address)) return null
    }
    return null
  }
}

/** The address of the entry just before the one in view, or null at the start of the visit or where none was kept. */
export const addressBefore = () => trail.before()
