import type { Revision } from "@/lib/hero-types"
import type { PublicationOverview, Variant } from "../../api/publication-overview"
import type { CatalogFilter } from "@/lib/catalog-scope"

export function targetVariants(data: PublicationOverview, filter: CatalogFilter): Variant[] {
  if (filter.variantId) return data.variants.filter((v) => v.id === filter.variantId)
  if (!filter.seasonId) return []
  const season = data.seasons.find((s) => s.id === filter.seasonId)
  if (!season) return []
  const ids = new Set(data.variants.filter((v) => v.seasonId === season.id).map((v) => v.id))
  const result = new Map<string, Variant>()
  for (const v of data.variants.filter((v) => ids.has(v.id)))
    if (!result.has(v.rulesetId) || result.get(v.rulesetId)!.rulesetOrdinal < v.rulesetOrdinal)
      result.set(v.rulesetId, v)
  return [...result.values()]
}
export function selectCatalogRevisions(
  revisions: Revision[],
  data: PublicationOverview | undefined,
  filter: CatalogFilter,
  ruleset = "",
  includeUnscopedPublished = false,
) {
  const targets = data ? targetVariants(data, filter) : []
  if ((filter.seasonId || filter.variantId) && !targets.length) return []
  const selected = new Map<string, Revision>()
  const ordinal = (r: Revision) =>
    data?.variants.find((v) => v.id === r.effectiveFromPatchVariantId)?.rulesetOrdinal ?? -1
  for (const r of revisions) {
    if (r.state === "DISCARDED" || (ruleset && r.rulesetId !== ruleset)) continue
    const target = targets.find((v) => v.rulesetId === r.rulesetId)
    const rank = ordinal(r)
    const undated = includeUnscopedPublished && r.state === "PUBLISHED" && r.effectiveFromPatchVariantId === null
    if (targets.length && (!target || (rank < 0 && !undated) || rank > target.rulesetOrdinal)) continue
    const previous = selected.get(r.rulesetId)
    if (
      !previous ||
      ordinal(r) > ordinal(previous) ||
      (ordinal(r) === ordinal(previous) && r.revisionNo > previous.revisionNo)
    )
      selected.set(r.rulesetId, r)
  }
  return [...selected.values()]
}
