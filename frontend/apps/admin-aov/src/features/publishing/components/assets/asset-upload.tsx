import { useEffect, useRef, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Upload } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { creditHttpUrl, type MediaSourceInput } from "@aov/ui/lib/media-credit"
import { backendRequest } from "@/app/auth/session"
import { errorMessage } from "@/lib/api/errors"
import { uploadHeroImage, upgradeHeroImage } from "@/lib/api/publishing-api"
import { invalidateMediaAsset } from "@/features/media/api/media-cache"
import { MediaSourceFields } from "@/features/media/components/sources/media-source-fields"
import { imageFromUrl } from "../../model/import/image-url"
import { Field } from "../editing/fields"

/**
 * Sends a picture file: who it is credited to first, then the file or a link to it. With `replaces` the file takes the
 * place of that picture everywhere it is used; without, it becomes a new picture.
 */
export function AssetUpload({
  semanticType,
  replaces,
  initial,
  onUploaded,
  onBusyChange,
}: {
  semanticType: string
  replaces?: string
  /** The credit of the picture being replaced, to start from. */
  initial?: MediaSourceInput
  onUploaded: (assetId: string, fileName: string) => void
  onBusyChange: (busy: boolean) => void
}) {
  const queryClient = useQueryClient()
  const fileInput = useRef<HTMLInputElement>(null)
  const [source, setSource] = useState<MediaSourceInput>(
    initial ?? { type: "OTHER", label: "Ảnh do biên tập viên cung cấp", url: null },
  )
  const [link, setLink] = useState("")
  // The editor around may have moved on while a file was on its way: it must not land on what is open now.
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const missing = !source.label.trim()
    ? "Điền tên nguồn trước."
    : (source.url && !creditHttpUrl(source.url)) || (source.contactUrl && !creditHttpUrl(source.contactUrl))
      ? "URL nguồn và liên hệ phải bắt đầu bằng http:// hoặc https://."
      : source.ownerName?.trim()
        ? ""
        : "Điền chủ sở hữu trước."
  const send = useMutation({
    mutationFn: async (picked: File | Promise<File>) => {
      const file = await picked
      if (replaces) await upgradeHeroImage(backendRequest, replaces, file, fetch, source)
      const id =
        replaces ??
        (await uploadHeroImage(backendRequest, file, semanticType, { ...source, note: source.note ?? null }))
      await invalidateMediaAsset(queryClient, id)
      return { id, fileName: file.name }
    },
    meta: { silent: true },
    onSuccess: ({ id, fileName }) => {
      if (alive.current) onUploaded(id, fileName)
    },
  })
  const busy = send.isPending
  useEffect(() => {
    onBusyChange(busy)
    return () => onBusyChange(false)
  }, [busy, onBusyChange])
  return (
    <div className="space-y-3">
      <MediaSourceFields form="" value={source} onChange={setSource} disabled={busy} ownerRequired />
      <Button
        type="button"
        size="sm"
        disabled={busy || !!missing}
        title={missing || undefined}
        onClick={() => fileInput.current?.click()}
      >
        <Upload className="size-4" />
        {busy ? "Đang tải lên…" : "Chọn tệp"}
      </Button>
      <input
        ref={fileInput}
        type="file"
        aria-label="Tệp ảnh"
        hidden
        disabled={busy || !!missing}
        accept="image/png,image/jpeg,image/webp"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) send.mutate(file)
          event.target.value = ""
        }}
      />
      {!replaces && (
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <Field label="Hoặc liên kết tới tệp ảnh" type="url" form="" value={link} onChange={setLink} />
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!link || busy || !!missing}
            onClick={() => send.mutate(imageFromUrl(link))}
          >
            Tải về
          </Button>
        </div>
      )}
      {send.isError && (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage(send.error)}
        </p>
      )}
    </div>
  )
}
