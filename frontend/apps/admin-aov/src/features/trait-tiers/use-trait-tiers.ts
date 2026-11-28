import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { traitTierApi, traitTierKeys, type TierChange } from "./trait-tiers-api"

export function useTraitTierBoard(region: string) {
  return useQuery({
    queryKey: traitTierKeys.board(region),
    queryFn: ({ signal }) => traitTierApi.board(region, signal),
  })
}

export function useSaveTraitTiers() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ code, changes }: { code: string; changes: TierChange[] }) => traitTierApi.set(code, changes),
    onSettled: () => client.invalidateQueries({ queryKey: traitTierKeys.all }),
  })
}
