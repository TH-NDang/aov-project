import { useQuery } from "@tanstack/react-query"
import { useSearchParams } from "react-router"
import { backendRequest } from "@/app/auth/session"
import { createSkinBadgesApi } from "../../api/skin-badges-api"
import { defaultRulesetId } from "@/lib/default-ruleset"
import { type Request, publishingKeys } from "@/lib/api/publishing-api"

export function useImageContext(request: Request = backendRequest) {
  const [params, setParams] = useSearchParams()
  const rulesets = useQuery({
    queryKey: publishingKeys.rulesets,
    queryFn: () => createSkinBadgesApi(request).rulesets(),
  })
  const requested = params.get("ruleset") ?? ""
  const rulesetId = rulesets.data?.some((rule) => rule.id === requested) ? requested : defaultRulesetId(rulesets.data)
  const search = params.get("q") ?? ""
  return {
    rulesets,
    rulesetId,
    q: search.trim(),
    search,
    setSearch: (value: string) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          if (value) next.set("q", value)
          else next.delete("q")
          return next
        },
        { replace: true, preventScrollReset: true },
      ),
    setRuleset: (id: string) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          next.set("ruleset", id)
          return next
        },
        { preventScrollReset: true },
      ),
  }
}
