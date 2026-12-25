import { useState } from "react"
import { ImagePlus } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@aov/ui/components/dialog"
import { cn } from "@aov/ui/lib/utils"
import { AssetPicker } from "../../../publishing/components/assets/asset-picker"
import { HeroAsset } from "../../../publishing/components/editing/hero-asset"

/** A picture that is changed by clicking it. Where it cannot be changed, a click shows it large instead. */
export function IconButton({
  id,
  name,
  semanticType,
  round = false,
  className,
  onChange,
  open,
  onOpenChange,
}: {
  id: string | null
  name: string
  semanticType: string
  round?: boolean
  className?: string
  onChange?: (id: string | null) => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const [own, setOwn] = useState(false)
  const [uploading, setUploading] = useState(false)
  const shown = open ?? own
  const setOpen = (next: boolean) => {
    if (uploading) return
    setOwn(next)
    onOpenChange?.(next)
  }
  const shape = cn("size-full", round ? "rounded-full" : "rounded-lg")
  if (!onChange)
    return (
      <div className={cn("shrink-0", className)}>
        <HeroAsset id={id} alt={name} frameAspectRatio={1} preview className={shape} />
      </div>
    )
  const label = id ? `Đổi ảnh ${name}` : `Chọn ảnh ${name}`
  return (
    <>
      <button
        type="button"
        className={cn("are-icon group relative shrink-0 cursor-pointer", round && "rounded-full", className)}
        aria-label={label}
        title={label}
        onClick={() => setOpen(true)}
      >
        <HeroAsset id={id} frameAspectRatio={1} className={shape} />
        <span aria-hidden className={cn("are-icon-hint", round && "rounded-full")}>
          <ImagePlus />
        </span>
      </button>
      <Dialog open={shown} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Ảnh {name}</DialogTitle>
            <DialogDescription>Dùng chung cho mọi ngôn ngữ.</DialogDescription>
          </DialogHeader>
          <AssetPicker semanticType={semanticType} value={id} onChange={onChange} onBusyChange={setUploading} />
          {id && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="justify-self-start"
              disabled={uploading}
              onClick={() => onChange(null)}
            >
              Bỏ ảnh
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
