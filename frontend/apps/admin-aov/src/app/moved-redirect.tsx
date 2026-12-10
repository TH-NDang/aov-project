import { Navigate, useLocation } from "react-router"

/**
 * Sends an old address to where its page moved, keeping the query and hash, so saved links keep working. `hash` is the
 * part of the new page the old one became, used when the old address carries none.
 */
export function MovedRedirect({ to, hash }: { to: string; hash?: string }) {
  const location = useLocation()
  return <Navigate to={to + location.search + (location.hash || hash || "")} replace />
}
