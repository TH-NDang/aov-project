import { useQuery, type QueryClient } from "@tanstack/react-query"
import { backendRequest } from "@/app/auth/session"
import { useSession } from "@/app/auth/auth-gate"
import { selfProfile, userKeys } from "../../users/user-api"

import type { components } from "../generated/hero-api"
import { publishingKeys } from "@/lib/api/publishing-api"
export type Market = components["schemas"]["PublicationMarket"]
export type Season = components["schemas"]["PublicationSeason"]
export type Variant = components["schemas"]["PublicationVariant"]
export type Release = components["schemas"]["PublicationRelease"]
export type PublicationOverview = components["schemas"]["PublicationOverview"]
const REFRESH = 60_000
const overviewQuery = {
  queryKey: publishingKeys.overview,
  queryFn: () => backendRequest<PublicationOverview>("/admin/publication-overview"),
}
export function usePublicationOverview(enabled = true) {
  return useQuery({ ...overviewQuery, refetchInterval: REFRESH, enabled })
}
/** The patches for a write to go by, read again once they are older than what the pages show. */
export const readPublicationOverview = (client: QueryClient) =>
  client.fetchQuery({ ...overviewQuery, staleTime: REFRESH })

function useContentProfile() {
  const { actor } = useSession()
  const profile = useQuery({
    queryKey: userKeys.selfOf(actor?.issuer, actor?.subject),
    queryFn: ({ signal }) => selfProfile(signal),
    enabled: !!actor,
  })
  return profile.data
}
export function useContentLocale() {
  return useContentProfile()?.locale || "vi-VN"
}
export const phaseLabels: Record<string, string> = {
  RECORDED: "Đã ghi nhận",
  AWAITING_CONFIRMATION: "Chờ xác nhận áp dụng",
  CURRENT: "Đang áp dụng",
  UPCOMING: "Sắp tới",
  PAST: "Đã áp dụng",
  ENDED: "Đã kết thúc",
  DRAFT: "Bản nháp",
  CANCELLED: "Đã hủy",
  PUBLISHED: "Đã xuất bản",
}

export function marketReleaseLabel(release: Release, market?: Market) {
  if (release.phase === "AWAITING_CONFIRMATION" && market && !market.available) return "Đã ghi ngày phát hành"
  return phaseLabels[release.phase] ?? release.phase
}
