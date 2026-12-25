import { Navigate, useLocation } from "react-router"

/**
 * Sends an old address to where its page moved, keeping the query and hash, so saved links keep working. `to` may carry
 * a query of its own, for a page that became one part of another, and `hash` the part of the new page the old one
 * became, used when the old address carries none.
 */
export function MovedRedirect({ to, hash }: { to: string; hash?: string }) {
  const location = useLocation()
  const [pathname, own] = to.split("?")
  const search = [own, location.search.slice(1)].filter(Boolean).join("&")
  return <Navigate to={pathname + (search && `?${search}`) + (location.hash || hash || "")} replace />
}
