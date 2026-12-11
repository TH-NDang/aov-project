import { useEffect } from "react"
import { matchRoutes, type RouteObject } from "react-router"
import { watchLinkIntent } from "@aov/ui/lib/link-intent"
import { breadcrumbRoutes } from "./breadcrumb-routes"

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "")

/** Fetches the code of every route an address opens; the router then finds it here when the link is followed. */
export function loadPageCode(routes: RouteObject[], address: string) {
  for (const { route } of matchRoutes(routes, address) ?? []) {
    if (typeof route.lazy === "function") void Promise.resolve(route.lazy()).catch(() => undefined)
  }
}

/**
 * Asks for the code of a page as soon as the pointer, a finger or the focus comes to a link to it, so the page usually
 * opens at once instead of after a wait with nothing to show for it.
 */
export function usePagesAhead() {
  useEffect(() => {
    const asked = new Set<string>()
    return watchLinkIntent(BASE, (address) => {
      if (asked.has(address)) return
      asked.add(address)
      loadPageCode(breadcrumbRoutes(), address)
    })
  }, [])
}
