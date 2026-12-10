import { useEffect } from "react"
import { matchRoutes, type RouteObject } from "react-router"
import { breadcrumbRoutes } from "./breadcrumb-routes"

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "")

/** The address inside Admin a link leads to, or null for one that leaves it. */
function addressOf(target: EventTarget | null) {
  const link = target instanceof Element ? target.closest<HTMLAnchorElement>("a[href]") : null
  if (!link || link.origin !== location.origin || (link.target && link.target !== "_self")) return null
  const { pathname } = link
  if (pathname !== BASE && !pathname.startsWith(`${BASE}/`)) return null
  return pathname.slice(BASE.length) || "/"
}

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
    const near = (event: Event) => {
      const address = addressOf(event.target)
      if (address === null || asked.has(address)) return
      asked.add(address)
      loadPageCode(breadcrumbRoutes(), address)
    }
    document.addEventListener("pointerover", near, { passive: true })
    document.addEventListener("touchstart", near, { passive: true })
    document.addEventListener("focusin", near)
    return () => {
      document.removeEventListener("pointerover", near)
      document.removeEventListener("touchstart", near)
      document.removeEventListener("focusin", near)
    }
  }, [])
}
