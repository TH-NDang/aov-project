import { useCallback } from "react"
import { useQuery } from "@tanstack/react-query"
import type { RichTextSettings } from "@aov/ui/lib/entity-rich-text"
import { useWikiAddress } from "../context/wiki-address"
import type { WikiCatalogScope } from "./wiki-catalog"
import { wikiReferencesQuery } from "./wiki-references"

/**
 * The reference catalog with each entry's Wiki page as the address a reader sees (ADR-039): rich text links with plain
 * anchors, which do not pass through the router.
 */
export function useWikiReferences(scope: WikiCatalogScope, { enabled = true }: { enabled?: boolean } = {}) {
  const { address } = useWikiAddress()
  const select = useCallback(
    (settings: RichTextSettings): RichTextSettings => ({
      ...settings,
      entities: settings.entities.map((entity) =>
        entity.destinations?.wiki
          ? { ...entity, destinations: { ...entity.destinations, wiki: address(entity.destinations.wiki) } }
          : entity,
      ),
    }),
    [address],
  )
  return useQuery({ ...wikiReferencesQuery(scope), select, enabled })
}
