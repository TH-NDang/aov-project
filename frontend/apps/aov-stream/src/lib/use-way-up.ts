import { useEffect } from "react"
import { useLocation, useNavigate, useNavigationType } from "react-router"
import { entryIndex } from "./page-history.ts"
import { trailMemory } from "./page-steps.ts"

const STORED = "stream-trail"

/** The pages of this tab's visit; a browser that keeps nothing starts each visit without them. */
function stored() {
  try {
    return sessionStorage.getItem(STORED)
  } catch {
    return null
  }
}

const memory = trailMemory(typeof window === "undefined" ? null : stored())

/** Writes down the page of each entry of the history as the reader comes to it, for the way back up to it. */
export function useTrail() {
  const location = useLocation()
  const action = useNavigationType()
  useEffect(() => {
    memory.visit(entryIndex(), location.pathname, action === "PUSH")
    try {
      sessionStorage.setItem(STORED, memory.save())
    } catch {
      // A link up then opens its page anew, at its top.
    }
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
    const step = memory.back(entryIndex(), pathname)
    return step == null ? null : () => void navigate(step)
  }
}
