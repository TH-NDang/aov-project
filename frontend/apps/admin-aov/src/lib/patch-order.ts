import type { components } from "@/features/publishing/generated/hero-api"
import { currentCatalogScope } from "./catalog-scope"

type PublicationOverview = components["schemas"]["PublicationOverview"]
type Variant = components["schemas"]["PublicationVariant"]

/** The patch in play among the patches of a ruleset: what stands before it is history, what follows is not live yet. */
export interface PatchOrder {
  /** The patch in play; empty for a ruleset no market plays. */
  current: string
  /** Where a patch stands; what no patch is known for comes before all of them. */
  at: (patchId?: string | null) => number
  /** The patch follows the one in play, as the one on the test server does. */
  isLater: (patchId?: string | null) => boolean
  /** The patches after the one in play, the nearest first. */
  later: readonly Variant[]
}

export function patchOrder(data: PublicationOverview, rulesetId: string): PatchOrder {
  const own = data.variants.filter((variant) => variant.rulesetId === rulesetId)
  const ordinals = new Map(own.map((variant) => [variant.id, variant.rulesetOrdinal]))
  const at = (patchId?: string | null) => ordinals.get(patchId ?? "") ?? -1
  const { variantId } = currentCatalogScope(data)
  const current = ordinals.has(variantId) ? variantId : ""
  const isLater = (patchId?: string | null) => !!current && at(patchId) > at(current)
  return {
    current,
    at,
    isLater,
    later: own.filter(({ id }) => isLater(id)).sort((a, b) => a.rulesetOrdinal - b.rulesetOrdinal),
  }
}
