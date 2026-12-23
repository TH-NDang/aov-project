import { useQuery } from "@tanstack/react-query"
import { backendRequest } from "@/app/auth/session"
import { createSkinBadgesApi, badgeKeys } from "../../api/skin-badges-api"

const api = createSkinBadgesApi(backendRequest)

/** Looks up one skin badge by code; badges are listed per locale, so it pages until the code turns up. */
export function useSkinBadge(code: string | null, language: string) {
  const result = useQuery({
    queryKey: badgeKeys.selected(language, code),
    queryFn: async ({ signal }) => {
      const first = await api.badges("", language, code!, 0, signal)
      const items = [...first.items]
      let page = first
      while (!items.some((badge) => badge.code === code) && (page.page + 1) * page.size < page.totalElements) {
        page = await api.badges("", language, code!, page.page + 1, signal)
        items.push(...page.items)
      }
      return { ...first, items }
    },
    enabled: !!code,
    staleTime: 60000,
  })
  return { result, badge: result.data?.items.find((item) => item.code === code) }
}
