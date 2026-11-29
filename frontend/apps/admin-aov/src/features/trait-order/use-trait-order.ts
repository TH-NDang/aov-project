import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { traitOrderApi, traitOrderKeys } from "./trait-order-api"

export function useTraitOrderBoard(region: string) {
  return useQuery({
    queryKey: traitOrderKeys.board(region),
    queryFn: ({ signal }) => traitOrderApi.board(region, signal),
  })
}

export function useSaveTraitOrder() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ code, heroes, revision }: { code: string; heroes: string[]; revision: string }) =>
      traitOrderApi.set(code, heroes, revision),
    onSettled: () => client.invalidateQueries({ queryKey: traitOrderKeys.all }),
  })
}
