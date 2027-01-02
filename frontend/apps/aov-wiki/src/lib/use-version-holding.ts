import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { useWikiContext } from "../context/wiki-context"
import { testServerQuery } from "./updates-api"
import { wikiScopeKey, type WikiCatalogScope } from "./wiki-catalog"

/**
 * What a link names can be missing from the version this reader gets: an item only a newer version has, sent from a
 * market that plays it, or one their own version took out. The page then moves to a version that has it: the reader's
 * own, the one in force, or one still to come (ADR-105). It moves once; a reader who then picks another version stays
 * there. Returns whether that is still being worked out, so "not found" waits for the answer.
 *
 * `wanted` names what the page cannot find, and is empty while it has everything; `holds` reads whether a version has it.
 */
export function useVersionHolding(
  wanted: string,
  holds: (client: QueryClient, scope: WikiCatalogScope) => Promise<boolean>,
) {
  const scope = useWikiContext()
  const client = useQueryClient()
  const { region, locale, patchVariantId, seasonId, homeVersionId = "", moveToVersion } = scope
  const shown = seasonId ? null : patchVariantId
  const [move, setMove] = useState({ wanted: "", to: "", landed: false })
  if (move.wanted && !move.landed && move.to === shown) setMove({ ...move, landed: true })
  const seeks = !!wanted && !(move.landed && move.wanted === wanted)
  const search = useQuery({
    queryKey: ["wiki", "version-holding", ...wikiScopeKey(scope), homeVersionId, wanted],
    queryFn: async () => {
      const waiting = await client.fetchQuery(testServerQuery({ region, locale }))
      for (const version of new Set([homeVersionId, "", ...waiting.map((release) => release.variantId)]))
        if (version !== shown && (await holds(client, { region, locale, patchVariantId: version || null })))
          return version
      return null
    },
    enabled: seeks,
    staleTime: 60_000,
    retry: 1,
  })
  const found = seeks ? search.data : null
  useEffect(() => {
    if (found === null || found === undefined) return
    setMove({ wanted, to: found, landed: false })
    moveToVersion(found)
  }, [found, wanted, moveToVersion])
  return seeks && !search.isError && found !== null
}
