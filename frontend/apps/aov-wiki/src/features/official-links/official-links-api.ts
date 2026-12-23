import { queryOptions } from "@tanstack/react-query"
import { OFFICIAL_LINKS_STATUS, type OfficialLinksStatus } from "../../lib/official-links"
import { siteFile } from "../../lib/wiki-api"

/** Every query key of the official links page. */
export const officialLinksKeys = {
  status: ["wiki", "official-links", "status"] as const,
}

/**
 * What the site's daily check found. The page works without it, on the days written in the list: the file is not there
 * on a development server or before the first check.
 */
export const officialLinksStatusQuery = queryOptions({
  queryKey: officialLinksKeys.status,
  queryFn: ({ signal }) => siteFile<OfficialLinksStatus>(OFFICIAL_LINKS_STATUS, signal),
  staleTime: 60 * 60_000,
  retry: false,
})
