import { useMutation, useQueryClient } from "@tanstack/react-query"
import { RotateCcw } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { backendRequest } from "@/app/auth/session"
import { createMediaAssetApi } from "../../api/media-asset-api"
import { invalidateMediaAsset } from "../../api/media-cache"

/** Serves an earlier version of the picture again, e.g. to undo a cut that framed the face badly. */
export function VersionReuseButton({
  asset,
  versionNo,
  versionId,
  disabled,
}: {
  asset: { id: string; version: number }
  versionNo: number
  versionId: string
  disabled?: boolean
}) {
  const client = useQueryClient()
  const reuse = useMutation({
    meta: { successMessage: `Đang dùng lại phiên bản ${versionNo}.` },
    mutationFn: () => createMediaAssetApi(backendRequest).activate(asset, versionId),
    onSuccess: () => invalidateMediaAsset(client, asset.id),
  })
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="h-7 px-2"
      disabled={disabled || reuse.isPending}
      onClick={() => reuse.mutate()}
    >
      <RotateCcw className="size-3.5" />
      Dùng lại
    </Button>
  )
}
