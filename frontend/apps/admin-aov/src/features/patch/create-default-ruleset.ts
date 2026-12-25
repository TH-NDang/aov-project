import { useMutation, useQueryClient } from "@tanstack/react-query"
import { backendRequest } from "@/app/auth/session"
import { createPublishingApi, publishingKeys } from "@/lib/api/publishing-api"
import { assignSharedRuleset, DEFAULT_RULESET_CODE } from "@/lib/default-ruleset"
import type { PublicationOverview } from "@/features/publishing/api/publication-overview"
import { invalidateReferenceCatalog } from "@/features/terminology/reference-api"

const api = createPublishingApi(backendRequest)

/** A new database has no ruleset; the Wiki only ever needs the one that every market shares. */
export function useCreateDefaultRuleset() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (markets: PublicationOverview["markets"]) => {
      const created = await api.send<{ id: string }>("/admin/rulesets", "POST", {
        code: DEFAULT_RULESET_CODE,
        description: "Bộ gameplay Liên Quân dùng chung giữa các thị trường.",
      })
      await assignSharedRuleset(
        backendRequest,
        created.id,
        markets.map((market) => market.id),
      )
    },
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: publishingKeys.rulesets }),
        client.invalidateQueries({ queryKey: publishingKeys.overview }),
        invalidateReferenceCatalog(client),
      ]),
    meta: { successMessage: "Đã tạo bộ quy tắc mặc định." },
  })
}
