import type { ReactNode } from "react"
import { matchRoutes, type UIMatch } from "react-router"
import { breadcrumbRoutes } from "./breadcrumb-routes"
import type { RouteHandle } from "./site-header"

type Step = { to: string; label: ReactNode }

/**
 * The pages down to the current one, read from the path: each leading part of it that is a page of its own becomes a step,
 * so a match shows the tournaments list, then the tournament, then the match. Redirect-only routes and the not-found page are left out.
 */
export function pageSteps(pathname: string): Step[] {
  const segments = pathname.split("/").filter(Boolean)
  const prefixes = ["/", ...segments.map((_, index) => `/${segments.slice(0, index + 1).join("/")}`)]
  const steps: Step[] = []
  for (const prefix of prefixes) {
    const last = matchRoutes(breadcrumbRoutes(), prefix)?.at(-1)
    const handle = last?.route.handle as RouteHandle | undefined
    if (!last || last.route.path === "*" || !handle?.crumb || handle.pageTab === false) continue
    const match = {
      id: last.route.id ?? prefix,
      pathname: last.pathname,
      params: last.params,
      data: undefined,
      loaderData: undefined,
      handle,
    } as UIMatch
    const label = handle.crumb(match)
    // A detail page titled like its list (game modes, twice) adds nothing to the trail.
    const previous = steps.at(-1)
    if (previous && typeof label === "string" && previous.label === label) previous.to = prefix
    else steps.push({ to: prefix, label })
  }
  return steps
}
