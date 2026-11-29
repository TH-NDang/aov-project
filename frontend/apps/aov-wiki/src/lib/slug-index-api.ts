import { queryOptions } from "@tanstack/react-query"
import { wikiSlugLookup, type WikiSlugEntry } from "@aov/ui/lib/wiki-routes"
import { wikiGet } from "./wiki-api"

/** Every query key of the slug index; reads and invalidation both use these. */
export const slugIndexKeys = {
  index: ["wiki", "slugs"] as const,
}

/**
 * The public slug of every entry in each language (ADR-039), arranged for lookups. Addresses are built and read with
 * it, so the last answer is kept in the browser and a returning reader's address resolves at once.
 */
export const slugIndexQuery = queryOptions({
  queryKey: slugIndexKeys.index,
  queryFn: ({ signal }) => wikiGet<{ entries: WikiSlugEntry[] }>("/slugs", signal),
  select: (answer) => wikiSlugLookup(answer.entries),
  meta: { storedAnswer: "wiki-slugs@1" },
  staleTime: 60_000,
  retry: 1,
})
