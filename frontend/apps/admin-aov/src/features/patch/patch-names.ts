import { formatCalendarDate } from "@aov/ui/lib/time-zone"
import { activeCatalogScope } from "@/lib/catalog-scope"
import type { PublicationOverview, Season, Variant } from "@/features/publishing/api/publication-overview"
import { onTestServer } from "@/features/publishing/components/setup/patch-test-server"

/** A patch by the day it is known by; one with another code keeps the code. */
export const patchName = ({ patchCode }: Pick<Variant, "patchCode">) =>
  /^\d{4}-\d{2}-\d{2}$/.test(patchCode) ? formatCalendarDate(patchCode) : patchCode

/** What sets a patch apart in a list of them; most are simply past. */
export function patchState(variant: Variant, data: PublicationOverview) {
  if (variant.status === "DRAFT") return "Bản nháp"
  if (activeCatalogScope(data).variantId === variant.id) return "Đang áp dụng"
  return onTestServer(variant, data) ? "Thử nghiệm" : null
}

export interface SeasonPatches {
  /** None for the patches no season holds. */
  season?: Season
  patches: Variant[]
}

/** The patches under their seasons, the newest first. */
export function patchesBySeason(data: PublicationOverview): SeasonPatches[] {
  const newest = [...data.variants].sort((a, b) => b.rulesetOrdinal - a.rulesetOrdinal)
  const seasons = [...data.seasons].sort((a, b) => b.ordinal - a.ordinal)
  return [
    ...seasons.map((season) => ({ season, patches: newest.filter((patch) => patch.seasonId === season.id) })),
    { patches: newest.filter((patch) => !seasons.some((season) => season.id === patch.seasonId)) },
  ].filter((group) => group.patches.length)
}
