import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import type { EntityIconResolver } from "@aov/ui/components/entity-reference-icon"
import { referenceTranslation, type EntityReference } from "@aov/ui/lib/entity-rich-text"
import { ARCANA_PAGE_TIER } from "@aov/ui/lib/arcana-page"
import type { ArcanaStat } from "@aov/ui/lib/arcana-totals"
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import { warehouseText } from "@aov/ui/lib/warehouse-content"
import { backendRequest } from "@/app/auth/session"
import { defaultRulesetId } from "@/lib/default-ruleset"
import { useContentLocale } from "@/features/publishing/api/publication-overview"
import { createPublishingApi, publishingKeys } from "@/lib/api/publishing-api"
import { useReferenceCatalog } from "@/features/terminology/catalog"
import { useLiveCatalog } from "@/features/warehouse/api/use-catalog-versions"
import { useWarehouseCatalog, useWarehouseMetadata } from "@/features/warehouse/api/warehouse-api"

export type BuildKind = "item" | "enchantment" | "arcana" | "spell"

const KINDS: BuildKind[] = ["item", "enchantment", "arcana", "spell"]

export interface BuildReferences {
  lookup: (kind: BuildKind, id: string | null | undefined) => EntityReference | undefined
  options: Record<BuildKind, EntityReference[]>
  resolveIcon?: EntityIconResolver
  /** Whether an arcana may go on a build's page: only tier III does. Every arcana passes until the tiers have loaded. */
  onArcanaPage: (entity: EntityReference) => boolean
  /** The tier, color and stats of an arcana, once the arcana warehouse has loaded. */
  arcana: (
    id: string | null | undefined,
  ) => { tier: number | null | undefined; color: string; statKeys: string[]; stats: ArcanaStat[] } | undefined
  /** Whether the arcana warehouse has loaded, so an arcana without a color is one the warehouse does not color. */
  arcanaLoaded: boolean
  /** The shop group of an item, the item category code the build rules read, once the item warehouse has loaded. */
  itemGroup: (id: string | null | undefined) => string | null
  /** The groups of the shop in its order, with the items of each, the finished and dearest ones first. */
  shop: { code: string; name: string; ids: string[] }[]
  /** The colour of an enchantment's branch, which rims its icon as in the game, once the warehouse has loaded. */
  enchantmentTone: (id: string | null | undefined) => string | undefined
}

export const referenceName = (entity: EntityReference | undefined, fallback = "Chưa xác định") =>
  (entity && referenceTranslation(entity, "vi-VN")?.name) || fallback

const publishing = createPublishingApi(backendRequest)

/**
 * What the build rules and icons read of the warehouse, by identifier, as players have it now: each arcana's tier, color
 * and stat keys, each item's shop group, the shop itself and each enchantment's branch colour. Each map is undefined
 * until its warehouse has loaded. With `ahead`, items are read as the newest version holds them.
 */
function useBuildFacts(ahead: boolean) {
  const locale = useContentLocale()
  const rulesets = useQuery({ queryKey: publishingKeys.rulesets, queryFn: publishing.rulesets, staleTime: 60000 })
  const ruleset = defaultRulesetId(rulesets.data)
  const arcana = useLiveCatalog("arcana", ruleset, locale)
  const live = useLiveCatalog("items", ruleset, locale)
  const newest = useWarehouseCatalog("items", ruleset, locale)
  const items = ahead ? newest : live
  const enchantments = useLiveCatalog("enchantments", ruleset, locale)
  const branches = useWarehouseMetadata("enchantments")
  const groups = useWarehouseMetadata("items")
  return useMemo(
    () => ({
      arcana: arcana.data
        ? new Map(
            arcana.data.map((entry) => [
              entry.id,
              {
                tier: entry.content.tier,
                color: entry.content.color,
                statKeys: entry.content.stats.map((stat) => stat.key),
                stats: entry.content.stats.map(({ key, value, unit }) => ({ key, value, unit: unit ?? null })),
              },
            ]),
          )
        : undefined,
      items: items.data
        ? new Map(items.data.map((entry) => [entry.id, entry.content.categoryCode ?? null]))
        : undefined,
      shop: [...(groups.data ?? [])]
        .sort((a, b) => a.displayOrder - b.displayOrder)
        .map((group) => ({
          code: group.code,
          name: warehouseText(group.translations, locale)?.name || group.code,
          ids: (items.data ?? [])
            .filter((entry) => entry.content.categoryCode === group.code)
            .sort(({ content: a }, { content: b }) => (b.tier ?? 0) - (a.tier ?? 0) || (b.price ?? 0) - (a.price ?? 0))
            .map((entry) => entry.id),
        })),
      tones: enchantments.data
        ? new Map(
            enchantments.data.flatMap((entry) => {
              const code = entry.content.branchCode
              if (!code) return []
              const color = branches.data?.find((branch) => branch.code === code)?.color ?? null
              return [[entry.id, enchantmentBranchColor({ code, color })] as const]
            }),
          )
        : undefined,
    }),
    [arcana.data, items.data, groups.data, enchantments.data, branches.data, locale],
  )
}

/**
 * Items, enchantments, arcana and spells of the Wiki, from the shared reference catalog, by kind and identifier. Builds
 * for a version players do not have yet are read `ahead`, so that the items it brings stand in their shop groups.
 */
export function useBuildReferences({ ahead = false } = {}): BuildReferences {
  const { entities, resolveIcon } = useReferenceCatalog()
  const facts = useBuildFacts(ahead)
  return useMemo(() => {
    const byKey = new Map<string, EntityReference>()
    const options = Object.fromEntries(KINDS.map((kind) => [kind, [] as EntityReference[]])) as Record<
      BuildKind,
      EntityReference[]
    >
    for (const entity of entities)
      if ((KINDS as string[]).includes(entity.kind)) {
        byKey.set(`${entity.kind}:${entity.id}`, entity)
        options[entity.kind as BuildKind].push(entity)
      }
    for (const kind of KINDS) options[kind].sort((a, b) => referenceName(a).localeCompare(referenceName(b), "vi"))
    return {
      lookup: (kind, id) => (id ? byKey.get(`${kind}:${id}`) : undefined),
      options,
      resolveIcon,
      onArcanaPage: (entity) => !facts.arcana || facts.arcana.get(entity.id)?.tier === ARCANA_PAGE_TIER,
      arcana: (id) => (id ? facts.arcana?.get(id) : undefined),
      arcanaLoaded: !!facts.arcana,
      itemGroup: (id) => (id ? (facts.items?.get(id) ?? null) : null),
      shop: facts.shop,
      enchantmentTone: (id) => (id ? facts.tones?.get(id) : undefined),
    }
  }, [entities, resolveIcon, facts])
}
