import { useMemo } from "react"
import type { WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { EmptyState, ErrorState, LoadingState } from "@/components/query-state"
import { isGameplayChange, useCatalogChanges } from "./catalog-changes"
import { CatalogPatchNotes } from "./catalog-patch-notes"

/** What a patch changed in one catalog, read like the Wiki's patch page. */
export function WarehousePatchChanges({
  kind,
  rulesetId,
  variantId,
  locale,
}: {
  kind: WarehouseKind
  rulesetId: string
  variantId: string
  locale: string
}) {
  const query = useCatalogChanges(kind, rulesetId, locale)
  const rows = useMemo(
    () => (query.data ?? []).filter((change) => change.patchVariantId === variantId && isGameplayChange(change)),
    [query.data, variantId],
  )
  if (query.isPending) return <LoadingState />
  if (query.isLoadingError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  if (!rows.length) return <EmptyState>Patch này không đổi gì ở đây.</EmptyState>
  return <CatalogPatchNotes kind={kind} rows={rows} variantId={variantId} locale={locale} />
}
