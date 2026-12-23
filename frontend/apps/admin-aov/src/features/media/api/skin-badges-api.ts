import { createPublishingApi, type Request } from "@/lib/api/publishing-api"
import type { PageSlice } from "@/lib/hero-types"
import type { components } from "../../publishing/generated/hero-api"

type Schemas = components["schemas"]
export type BadgeKind = Schemas["SkinBadgeView"]["kind"]
export type SkinBadgeTranslation = Schemas["SkinBadgeTranslation"]
export type SkinBadgeRecord = Schemas["SkinBadgeView"]
type BadgeSkin = Schemas["SkinBadgeRelation"]
/** One body for both writes: the contract splits it into SkinBadgeCreate and SkinBadgeUpdate. */
interface BadgeInput {
  code?: string
  regionCode?: string
  kind: BadgeKind
  translations: SkinBadgeTranslation[]
  expectedVersion?: number
}

export const badgeKeys = {
  all: ["skin-badges"] as const,
  library: (rulesetId: string, locale: string) => ["skin-badges", "library", rulesetId, locale] as const,
  skins: (id: string, rulesetId: string, locale: string) => ["skin-badges", "skins", id, rulesetId, locale] as const,
  selected: (locale: string, code: string | null | undefined) => ["skin-badges", "selected", locale, code] as const,
}

export function createSkinBadgesApi(request: Request) {
  const badges = (rulesetId: string, locale: string, q: string, page = 0, signal?: AbortSignal, size = 20) => {
    const query = new URLSearchParams({ locale, page: String(page), size: String(size) })
    if (rulesetId) query.set("rulesetId", rulesetId)
    if (q.trim()) query.set("q", q.trim())
    return request<PageSlice<SkinBadgeRecord>>(`/admin/skin-badges?${query}`, { signal })
  }
  return {
    badges,
    /** Every badge at once: there are fewer than a hundred, and the page groups and searches them itself. */
    allBadges: async (rulesetId: string, locale: string, signal?: AbortSignal) => {
      const all: SkinBadgeRecord[] = []
      for (let page = 0; ; page++) {
        const { items, totalElements } = await badges(rulesetId, locale, "", page, signal, 100)
        all.push(...items)
        if (!items.length || all.length >= totalElements) return all
      }
    },
    skins: (id: string, rulesetId: string, locale: string, page = 0, signal?: AbortSignal) => {
      const query = new URLSearchParams({ rulesetId, locale, page: String(page), size: "20" })
      return request<PageSlice<BadgeSkin>>(`/admin/skin-badges/${id}/skins?${query}`, { signal })
    },
    saveBadge: (value: BadgeInput, badge?: SkinBadgeRecord | null) =>
      request<SkinBadgeRecord>(`/admin/skin-badges${badge ? `/${badge.id}` : ""}`, {
        method: badge ? "PUT" : "POST",
        body: JSON.stringify(
          badge ? { expectedVersion: badge.version, kind: value.kind, translations: value.translations } : value,
        ),
      }),
    ...createPublishingApi(request),
  }
}
