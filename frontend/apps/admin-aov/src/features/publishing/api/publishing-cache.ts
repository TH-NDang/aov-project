import type { QueryClient } from "@tanstack/react-query"
import { invalidateReferenceCatalog } from "../../terminology/reference-api"
import { badgeKeys } from "../../media/api/skin-badges-api"
import { publishingKeys } from "@/lib/api/publishing-api"

/** Refresh catalogs derived from hero revisions, including badge usage. */
export function invalidateHeroCatalogs(cache: QueryClient) {
  return Promise.all([
    invalidateReferenceCatalog(cache),
    ...[publishingKeys.heroes, badgeKeys.all, publishingKeys.overview, publishingKeys.allStatSamples].map((queryKey) =>
      cache.invalidateQueries({ queryKey }),
    ),
  ])
}
