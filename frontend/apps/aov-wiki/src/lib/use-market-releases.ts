import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import type { ChangeDomain } from "./wiki-patch-changes"
import type { WikiCatalogScope } from "./wiki-catalog"
import { marketReleases, type MarketRelease } from "./market-releases"
import { patchChangesQuery, patchReleasesQuery, testServerChangesQuery, testServerQuery } from "./updates-api"

/**
 * Every version some market plays, for pages that read one market after another. A market can get a version weeks before
 * the Wiki's own, which then lists it only among the test server's. Both lists are needed: without the second, figures
 * of a new version would pass for the one before it.
 */
export function useMarketReleases(scope: WikiCatalogScope) {
  const released = useQuery(patchReleasesQuery(scope))
  const testing = useQuery(testServerQuery(scope))
  const data = useMemo(
    () => (released.data && testing.data ? marketReleases(released.data, testing.data) : undefined),
    [released.data, testing.data],
  )
  const lists = [released, testing]
  return {
    data,
    isPending: lists.some((list) => list.isPending),
    isError: lists.some((list) => list.isError),
    refetch: () => lists.forEach((list) => void (list.isError && list.refetch())),
  }
}

/** What a version changes in one domain, from the notes the Wiki has of it. */
export const releaseChangesQuery = (scope: WikiCatalogScope, release: MarketRelease, domain: ChangeDomain) =>
  release.ahead ? testServerChangesQuery(scope, release, domain) : patchChangesQuery(scope, release, domain)
