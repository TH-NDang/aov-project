import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Plus, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@aov/ui/components/dialog"
import { useSession } from "@/app/auth/auth-gate"
import { errorMessage } from "@/lib/api/errors"
import { AssetPicker } from "../../../publishing/components/assets/asset-picker"
import { HeroAsset } from "../../../publishing/components/editing/hero-asset"
import { warehouseApi, warehouseKeys } from "../../api/warehouse-api"

/**
 * The pictures the item had before this one (ADR-085). They belong to the item, not to one of its versions: adding or
 * removing one shows on the Wiki at once, with no draft.
 */
export function ItemOldIcons({ id }: { id: string }) {
  const canChange = useSession().actor?.capabilities.includes("item:publish") ?? false
  const client = useQueryClient()
  const [adding, setAdding] = useState(false)
  const [uploading, setUploading] = useState(false)
  const icons = useQuery({
    queryKey: warehouseKeys.oldIcons(id),
    queryFn: ({ signal }) => warehouseApi.oldIcons(id, signal),
  })
  const change = useMutation({
    mutationFn: ({ assetId, kept }: { assetId: string; kept: boolean }) =>
      kept ? warehouseApi.addOldIcon(id, assetId) : warehouseApi.removeOldIcon(id, assetId),
    // Said where the change was asked for: in the open dialog, else under the title.
    meta: { silent: true },
    onSuccess: (saved) => {
      client.setQueryData(warehouseKeys.oldIcons(id), saved)
      setAdding(false)
    },
  })
  const failure = icons.error ?? change.error
  const problem = failure && (
    <p role="alert" className="type-meta text-destructive">
      {errorMessage(failure)}
    </p>
  )
  const assetIds = icons.data?.assetIds ?? []
  const open = (next: boolean) => {
    change.reset()
    setAdding(next)
  }
  // A reader without the right to change it has nothing to see in an empty section.
  if (!canChange && !failure && !assetIds.length) return null
  return (
    <section className="grid gap-3" aria-label="Hình cũ">
      <header className="flex min-h-8 items-center gap-2">
        <h2 className="type-section-title min-w-0 flex-1 truncate">Hình cũ</h2>
        {canChange && (
          <Button type="button" variant="outline" size="sm" disabled={!icons.data} onClick={() => open(true)}>
            <Plus /> Thêm hình cũ
          </Button>
        )}
      </header>
      {!adding && problem}
      {icons.data && !assetIds.length && <p className="type-meta">Chưa có hình nào.</p>}
      {assetIds.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {assetIds.map((assetId, index) => (
            <li key={assetId} className="relative">
              <HeroAsset
                id={assetId}
                alt={`Hình cũ ${index + 1}`}
                frameAspectRatio={1}
                preview
                className="size-16 rounded-lg"
              />
              {canChange && (
                <Button
                  type="button"
                  variant="secondary"
                  size="icon-sm"
                  className="absolute -top-2 -right-2 size-6 rounded-full border"
                  aria-label={`Bỏ hình cũ ${index + 1}`}
                  title="Bỏ hình này"
                  disabled={change.isPending}
                  onClick={() => change.mutate({ assetId, kept: false })}
                >
                  <X />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <Dialog open={adding} onOpenChange={(next) => !uploading && open(next)}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Thêm hình cũ</DialogTitle>
            <DialogDescription>Chọn xong là hiện ngay trên Wiki.</DialogDescription>
          </DialogHeader>
          <AssetPicker
            semanticType="ITEM_ICON"
            value={null}
            onChange={(assetId) => change.mutate({ assetId, kept: true })}
            onBusyChange={setUploading}
          />
          {problem}
        </DialogContent>
      </Dialog>
    </section>
  )
}
