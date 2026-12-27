import { useMemo, useState } from "react"
import { Plus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import { warehouseName, type WarehouseKind } from "@aov/ui/lib/warehouse-content"
import { useSession } from "@/app/auth/auth-gate"
import type { PublicationOverview, Variant } from "@/features/publishing/api/publication-overview"
import { onTestServer } from "@/features/publishing/components/setup/patch-test-server"
import { usePatchSources } from "@/features/publishing/components/patch-changes/patch-sources"
import { preferredSourceUrl } from "@/features/publishing/model/patch-changes/patch-source-model"
import { useWarehouseCatalog } from "@/features/warehouse/api/warehouse-api"
import { changeDomain, useCatalogChanges } from "@/features/warehouse/components/history/catalog-changes"
import { WarehouseChangeHistory } from "@/features/warehouse/components/history/warehouse-change-history"
import { WarehousePatchChanges } from "@/features/warehouse/components/history/warehouse-patch-changes"
import { EntryPicker } from "./entry-picker"
import { PATCH_DOMAINS } from "./use-patch-counts"
import { ToolSheet } from "@/components/tool-sheet"

/** What the patch changed in one catalog, and the way to file another entry under it. */
export function WarehouseChanges({
  kind,
  variant,
  data,
  locale,
}: {
  kind: WarehouseKind
  variant: Variant
  data: PublicationOverview
  locale: string
}) {
  const capabilities = useSession().actor?.capabilities ?? []
  const canRecord =
    variant.status === "PUBLISHED" &&
    capabilities.includes("patch:write") &&
    capabilities.includes(`${changeDomain[kind].toLowerCase()}:publish`)
  return (
    <div className="grid justify-items-start gap-4">
      {canRecord && <RecordEntry kind={kind} variant={variant} data={data} locale={locale} />}
      <div className="w-full min-w-0">
        <WarehousePatchChanges kind={kind} rulesetId={variant.rulesetId} variantId={variant.id} locale={locale} />
      </div>
    </div>
  )
}

function RecordEntry({ kind, variant, data, locale }: Parameters<typeof WarehouseChanges>[0]) {
  const catalog = useWarehouseCatalog(kind, variant.rulesetId, locale)
  const changes = useCatalogChanges(kind, variant.rulesetId, locale)
  const sources = usePatchSources(variant.id).data ?? []
  const [picking, setPicking] = useState(false)
  const [entryId, setEntryId] = useState<string | null>(null)
  const label = PATCH_DOMAINS.find((domain) => domain.key === kind)!.title.toLocaleLowerCase("vi")
  const entries = useMemo(
    () =>
      (catalog.data ?? [])
        .map((row) => ({
          id: row.id,
          name: warehouseName(row, locale),
          code: row.code,
          iconAssetId: row.content.iconAssetId,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, locale)),
    [catalog.data, locale],
  )
  const recorded = new Set(
    changes.data?.filter((row) => row.patchVariantId === variant.id && row.confirmed).map((row) => row.ownerId),
  )
  const testing = onTestServer(variant, data)
  // An item keeps a source link of its own; it starts from the patch's.
  const sourceUrl =
    preferredSourceUrl(sources, locale) ??
    data.releases.find((release) => release.variantId === variant.id && release.sourceUrl)?.sourceUrl ??
    ""
  return (
    <>
      <EntryPicker
        title={`Thêm ${label}`}
        trigger={
          <Button type="button" variant="outline" disabled={!entries.length}>
            <Plus aria-hidden /> Thêm {label}
          </Button>
        }
        entries={entries}
        note={(entry) => (recorded.has(entry.id) ? "Đã ghi" : null)}
        // The test server changes an entry more than once, so what is recorded for it can be recorded again.
        isDisabled={(entry) => recorded.has(entry.id) && !testing}
        open={picking}
        onOpenChange={setPicking}
        onPick={setEntryId}
      />
      <ToolSheet
        title={entries.find((entry) => entry.id === entryId)?.name ?? ""}
        open={!!entryId}
        onClose={() => setEntryId(null)}
      >
        {entryId && (
          <WarehouseChangeHistory
            key={entryId}
            kind={kind}
            entryId={entryId}
            rulesetId={variant.rulesetId}
            locale={locale}
            patchContext={{
              variantId: variant.id,
              sourceUrl,
              onSaved: () => {
                toast.success("Đã lưu ghi chú cho patch.")
                setEntryId(null)
              },
            }}
          />
        )}
      </ToolSheet>
    </>
  )
}
