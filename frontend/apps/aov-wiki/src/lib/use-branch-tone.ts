import { useCallback } from "react"
import { useQuery } from "@tanstack/react-query"
import { enchantmentBranchColor } from "@aov/ui/lib/enchantment-colors"
import { useWikiContext } from "../context/wiki-context"
import { warehouseGroupsQuery } from "./warehouse-api"

/**
 * The colour of an enchantment branch by its code, which rims the branch's enchantments as in the game: the branch's
 * own colour once the branches have loaded, the shared default before. `enabled` false reads nothing.
 */
export function useBranchTone(enabled = true) {
  const { locale } = useWikiContext()
  const branches = useQuery({ ...warehouseGroupsQuery("enchantments", locale), enabled })
  return useCallback(
    (code: string | null | undefined) =>
      code
        ? enchantmentBranchColor({ code, color: branches.data?.find((branch) => branch.code === code)?.color ?? null })
        : undefined,
    [branches.data],
  )
}
