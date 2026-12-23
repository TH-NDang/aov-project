import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ImageOff, ImagePlus, Images, ImageUp } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { cn } from "@aov/ui/lib/utils"
import { backendRequest, getSession } from "@/app/auth/session"
import { createPublishingApi } from "@/lib/api/publishing-api"
import { mediaKeys } from "@/features/media/api/media-cache"
import { AssetShelf } from "./asset-shelf"
import { AssetUpload } from "./asset-upload"

const api = createPublishingApi(backendRequest)
const ROUND = ["HERO_SKILL_ICON", "SPELL_ICON", "ARCANA_ICON", "ENCHANTMENT_ICON"]
const quiet = () => {}

/** The picture in a slot, and three ways to change it; the one that is pressed opens under the picture. */
export function AssetPicker({
  semanticType,
  value,
  onChange,
  onUploaded,
  onBusyChange = quiet,
}: {
  semanticType: string
  value: string | null
  onChange: (value: string) => void
  onUploaded?: (assetId: string, fileName: string) => void
  onBusyChange?: (busy: boolean) => void
}) {
  const shape = ROUND.includes(semanticType) ? "rounded-full" : "rounded-md"
  const [open, setOpen] = useState<"shelf" | "new" | "better" | null>(null)
  const [improved, setImproved] = useState(false)
  const writable = getSession().actor?.capabilities.includes("media:write")
  const way = (key: NonNullable<typeof open>) => ({
    type: "button" as const,
    size: "sm" as const,
    variant: open === key ? ("secondary" as const) : ("outline" as const),
    "aria-expanded": open === key,
    onClick: () => {
      setImproved(false)
      setOpen(open === key ? null : key)
    },
  })
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <Picture value={value} shape={shape} />
        <div className="flex min-w-0 flex-wrap gap-2">
          <Button {...way("shelf")}>
            <Images className="size-4" /> Chọn từ kho
          </Button>
          {writable && (
            <Button {...way("new")}>
              <ImagePlus className="size-4" /> Tải ảnh mới
            </Button>
          )}
          {writable && value && (
            <Button {...way("better")} title="Thay tệp nét hơn của cùng tấm ảnh, mọi nơi đang dùng đổi theo">
              <ImageUp className="size-4" /> Thay tệp nét hơn
            </Button>
          )}
        </div>
      </div>
      {open === "shelf" && (
        <AssetShelf
          semanticType={semanticType}
          value={value}
          shape={shape}
          onPick={(assetId) => {
            onChange(assetId)
            setOpen(null)
          }}
        />
      )}
      {(open === "new" || open === "better") && (
        <AssetUpload
          key={open}
          semanticType={semanticType}
          replaces={open === "better" ? value! : undefined}
          onBusyChange={onBusyChange}
          onUploaded={(assetId, fileName) => {
            setOpen(null)
            if (open === "better") return setImproved(true)
            onChange(assetId)
            onUploaded?.(assetId, fileName)
          }}
        />
      )}
      {improved && (
        <p role="status" className="type-meta">
          Đã thay tệp. Không cần lưu hay xuất bản lại.
        </p>
      )}
    </div>
  )
}

function Picture({ value, shape }: { value: string | null; shape: string }) {
  const asset = useQuery({
    queryKey: mediaKeys.assetView(value, "detail"),
    queryFn: () => api.asset(value!),
    enabled: !!value,
    staleTime: 60000,
  })
  const url = asset.data?.currentUrl
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [url])
  const box = cn("size-16 shrink-0 border bg-muted", shape)
  if (url && !failed)
    return (
      <img
        src={url}
        alt="Ảnh đang chọn"
        className={cn(box, "object-contain")}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    )
  const broken = failed || asset.isError
  if (broken)
    return (
      <button
        type="button"
        className={cn(box, "grid place-items-center text-muted-foreground")}
        title="Tải lại ảnh"
        aria-label="Tải lại ảnh"
        onClick={() => {
          setFailed(false)
          void asset.refetch()
        }}
      >
        <ImageOff aria-hidden className="size-5" />
      </button>
    )
  return (
    <span className={cn(box, "type-meta grid place-items-center text-center")}>{value ? "Đang tải…" : "Chưa có"}</span>
  )
}
