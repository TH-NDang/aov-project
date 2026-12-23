import { useMemo } from "react"
import { usePublicationOverview } from "@/features/publishing/api/publication-overview"
import { currentCatalogScope } from "@/lib/catalog-scope"
import { patchOrder } from "@/lib/patch-order"
import { comingPatch } from "./coming-patch"

/** The patches of the ruleset players have, in order, and the one that comes after the patch in play. */
export function useComingPatch() {
  const { data } = usePublicationOverview()
  return useMemo(() => {
    const playing = data?.variants.find((variant) => variant.id === currentCatalogScope(data).variantId)
    if (!data || !playing) return {}
    const order = patchOrder(data, playing.rulesetId)
    return { order, coming: comingPatch(order.later, data) }
  }, [data])
}
