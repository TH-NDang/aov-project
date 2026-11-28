import { queryOptions } from "@tanstack/react-query"
import type { EntityReference, RichTextSettings } from "@aov/ui/lib/entity-rich-text"
import type { WarehouseKind } from "./warehouse-types"
import {
  warehousePath,
  wikiCatalogParameters,
  wikiScopeHref,
  wikiScopeKey,
  type WikiCatalogScope,
} from "./wiki-catalog"
import { wikiGet } from "./wiki-api"

/** Every query key of the reference catalog; reads and invalidation both use these. */
export const referenceKeys = {
  catalog: (scope: WikiCatalogScope) => ["wiki", "references", ...wikiScopeKey(scope), scope.section] as const,
}

const REFERENCE_TABS: Partial<Record<EntityReference["kind"], WarehouseKind>> = {
  item: "items",
  enchantment: "enchantments",
  arcana: "arcana",
  spell: "spells",
}

/** A term the Wiki's glossary lists. A word kept only for post translation has no page there and is not searched. */
export const inWikiGlossary = (entity: EntityReference) => entity.kind === "term" && entity.inGlossary !== false

export const wikiReferencesQuery = (scope: WikiCatalogScope) =>
  queryOptions({
    queryKey: referenceKeys.catalog(scope),
    queryFn: async ({ signal }) => {
      const { settings } = await wikiGet<{ settings: RichTextSettings }>(
        `/reference-catalog?${wikiCatalogParameters(scope)}`,
        signal,
      )
      return {
        ...settings,
        entities: settings.entities.map((entity) => {
          if (entity.kind === "term" && !inWikiGlossary(entity))
            return { ...entity, destinations: { ...entity.destinations, wiki: undefined } }
          const tab = REFERENCE_TABS[entity.kind]
          const destination = tab
            ? warehousePath(tab, entity.id)
            : entity.kind === "hero"
              ? `/hero/${encodeURIComponent(entity.id)}`
              : entity.kind === "skill" && entity.heroId
                ? `/hero/${encodeURIComponent(entity.heroId)}?${new URLSearchParams({ skill: entity.skillKey ?? "" })}`
                : entity.kind === "term"
                  ? `/terms/${encodeURIComponent(entity.id)}`
                  : null
          return destination
            ? {
                ...entity,
                destinations: {
                  ...entity.destinations,
                  wiki: wikiScopeHref(destination, scope),
                },
              }
            : entity
        }),
      }
    },
    staleTime: 60_000,
    retry: 1,
  })
