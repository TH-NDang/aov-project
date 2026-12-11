import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Crop, LoaderCircle } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@aov/ui/components/button"
import { currentMediaSources } from "@aov/ui/lib/media-credit"
import { backendRequest } from "@/app/auth/session"
import { errorMessage, isApiError } from "@/lib/api/errors"
import type { Request } from "@/lib/api/publishing-api"
import { createMediaAssetApi, type ManagedAsset, type ManagedVersion } from "../../api/media-asset-api"
import { invalidateMediaAsset, mediaKeys } from "../../api/media-cache"
import { primarySource } from "../../model/media-source-gaps"
import {
  PORTRAIT_SIZE,
  cutSource,
  frameAround,
  frameCentre,
  initialFrame,
  largestHeight,
  looksSoft,
  portraitFadeGradient,
  smallestHeight,
  type CutFrame,
} from "../../model/portrait-cut"
import { CutFrameStage, CutPreview } from "./cut-frame-stage"

const currentVersion = (asset: ManagedAsset | undefined) => asset?.versions.find((version) => version.current)

function cutError(error: unknown) {
  if (isApiError(error, "MEDIA_ASSET_VERSION_CONFLICT"))
    return "Ảnh dọc vừa thay đổi ở nơi khác. Đóng rồi mở lại để cắt."
  if (isApiError(error, "INVALID_MEDIA_OBJECT"))
    return "Ảnh bìa này không cắt được trên máy chủ: chỉ cắt được PNG và JPEG."
  return errorMessage(error)
}

/**
 * Remakes a portrait from the cover: the editor frames the face on the cover, the server cuts it to the game's
 * portrait size with the game's bottom fade and serves it as a new version of the same picture.
 */
export function PortraitCutEditor({
  portraitAssetId,
  coverAssetId,
  request = backendRequest,
}: {
  portraitAssetId: string
  coverAssetId: string
  request?: Request
}) {
  const [open, setOpen] = useState(false)
  const api = createMediaAssetApi(request)
  const portrait = useQuery({
    queryKey: mediaKeys.assetView(portraitAssetId, "managed"),
    queryFn: () => api.managed(portraitAssetId),
    enabled: open,
  })
  const cover = useQuery({
    queryKey: mediaKeys.assetView(coverAssetId, "managed"),
    queryFn: () => api.managed(coverAssetId),
    enabled: open,
  })
  const coverVersion = currentVersion(cover.data)

  if (!open)
    return (
      <Button type="button" variant="outline" className="w-full" onClick={() => setOpen(true)}>
        <Crop className="size-4" />
        Cắt lại từ ảnh bìa
      </Button>
    )
  return (
    <section className="space-y-3 rounded-xl border p-3" aria-label="Cắt lại ảnh dọc từ ảnh bìa">
      <div>
        <h3 className="type-label">Cắt lại từ ảnh bìa</h3>
        <p className="type-meta">
          Kéo khung vào khuôn mặt. Máy chủ cắt {PORTRAIT_SIZE.width} × {PORTRAIT_SIZE.height} và phủ lớp mờ đáy như ảnh
          của game.
        </p>
      </div>
      {(portrait.isPending || cover.isPending) && <p className="type-meta">Đang mở ảnh bìa…</p>}
      {(portrait.isError || cover.isError) && (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage(portrait.error ?? cover.error)}
        </p>
      )}
      {portrait.data && cover.isSuccess && !coverVersion && (
        <p className="type-meta">Ảnh bìa chưa có phiên bản nào để cắt.</p>
      )}
      {portrait.data && cover.data && coverVersion && (
        <CutForm
          key={coverVersion.id}
          portrait={portrait.data}
          cover={cover.data}
          coverVersion={coverVersion}
          request={request}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  )
}

function CutForm({
  portrait,
  cover,
  coverVersion,
  request,
  onClose,
}: {
  portrait: ManagedAsset
  cover: ManagedAsset
  coverVersion: ManagedVersion
  request: Request
  onClose: () => void
}) {
  const client = useQueryClient()
  const api = createMediaAssetApi(request)
  const size = { width: coverVersion.width, height: coverVersion.height }
  const [frame, setFrame] = useState<CutFrame>(() => initialFrame(size, coverVersion.focalPoint))
  const before = currentVersion(portrait)
  const fade = portraitFadeGradient()
  const cut = useMutation({
    meta: { silent: true },
    mutationFn: () =>
      api.cut(portrait.id, {
        expectedVersion: portrait.version,
        fromAssetId: cover.id,
        fromVersionId: coverVersion.id,
        frame,
        width: PORTRAIT_SIZE.width,
        height: PORTRAIT_SIZE.height,
        finish: "PORTRAIT_FADE",
        source: cutSource(
          primarySource(currentMediaSources(cover.provenance, coverVersion.id)),
          { assetId: cover.id, versionNo: coverVersion.versionNo },
          frame,
        ),
      }),
    onSuccess: async () => {
      await invalidateMediaAsset(client, portrait.id)
      toast.success("Đã cắt ảnh dọc mới. Ảnh cũ vẫn ở phần Phiên bản của tệp ảnh.")
      onClose()
    },
  })

  return (
    <div className="space-y-3">
      <CutFrameStage url={coverVersion.url} source={size} frame={frame} disabled={cut.isPending} onChange={setFrame} />
      <label className="grid gap-1">
        <span className="type-label">Cỡ khung</span>
        <input
          type="range"
          className="w-full accent-primary"
          min={smallestHeight(size)}
          max={largestHeight(size)}
          value={frame.height}
          disabled={cut.isPending}
          onChange={(event) => setFrame(frameAround(frameCentre(frame), Number(event.target.value), size))}
        />
      </label>
      <div className="mx-auto grid max-w-80 grid-cols-2 gap-3" aria-label="So sánh ảnh dọc">
        <figure className="min-w-0 space-y-1">
          <span className="block overflow-hidden rounded-md border" style={{ aspectRatio: "278 / 436" }}>
            {before && <img src={before.url} alt="" className="size-full object-cover" draggable={false} />}
          </span>
          <figcaption className="type-meta">Đang dùng</figcaption>
        </figure>
        <figure className="min-w-0 space-y-1">
          <span className="block overflow-hidden rounded-md border" style={{ aspectRatio: "278 / 436" }}>
            <CutPreview url={coverVersion.url} source={size} frame={frame} overlay={fade} />
          </span>
          <figcaption className="type-meta">Sau khi cắt</figcaption>
        </figure>
      </div>
      {looksSoft(frame) && (
        <p className="type-meta text-(--aov-warning)">Khung nhỏ nên ảnh sẽ bị phóng to và hơi mờ.</p>
      )}
      {cut.isError && (
        <p role="alert" className="text-sm text-destructive">
          {cutError(cut.error)}
        </p>
      )}
      <p className="type-meta">Ảnh mới thay ngay ở mọi nơi dùng ảnh này. Ảnh cũ được giữ để dùng lại khi cần.</p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" disabled={cut.isPending} onClick={onClose}>
          Đóng
        </Button>
        <Button type="button" size="sm" disabled={cut.isPending} onClick={() => cut.mutate()}>
          {cut.isPending ? <LoaderCircle className="size-4 animate-spin" /> : <Crop className="size-4" />}
          Cắt ảnh
        </Button>
      </div>
    </div>
  )
}
