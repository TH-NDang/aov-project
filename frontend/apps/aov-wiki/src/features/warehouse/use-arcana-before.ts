import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useWikiContext, type WikiPatch } from "../../context/wiki-context"
import { previousPatch } from "../../lib/hero-patch-line"
import { warehouseCatalogQuery } from "../../lib/warehouse-api"
import type { WarehouseStat } from "../../lib/warehouse-types"

const NONE: ReadonlyMap<string, readonly WarehouseStat[]> = new Map()

/**
 * The version a page's changes are measured from: the version in force for a patch on the test server, else the version
 * right before the one on screen. A whole season has no one version before it.
 */
export function useVersionBefore(): WikiPatch | undefined {
  const { options, shownPatch } = useWikiContext()
  const patches = options?.patches ?? []
  if (shownPatch?.onTest) return patches.find((patch) => patch.isCurrent)
  return previousPatch(patches, options?.seasons ?? [], shownPatch)
}

/**
 * The stats each arcana had in the version before the one on screen, by arcana. Read only while `enabled`, that is
 * while the version on screen changed some arcana, so a page without changes asks for nothing more.
 */
export function useArcanaBefore(enabled: boolean): ReadonlyMap<string, readonly WarehouseStat[]> {
  const scope = useWikiContext()
  const before = useVersionBefore()
  const query = useQuery({
    ...warehouseCatalogQuery(
      "arcana",
      before && !before.isCurrent
        ? { ...scope, seasonId: before.seasonId, patchVariantId: before.id }
        : { ...scope, seasonId: null, patchVariantId: null },
    ),
    // The browser keeps one copy of each armory: the version the reader picked, not this one.
    meta: undefined,
    enabled: enabled && !!before,
  })
  return useMemo(() => {
    if (!query.data) return NONE
    return new Map(
      query.data.flatMap((entry) => (entry.kind === "arcana" ? [[entry.id, entry.content.stats] as const] : [])),
    )
  }, [query.data])
}
