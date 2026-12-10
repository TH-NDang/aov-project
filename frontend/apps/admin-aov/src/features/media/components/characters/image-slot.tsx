import { ImagePlus } from "lucide-react"
import { cn } from "@aov/ui/lib/utils"
import { HeroAsset } from "@/features/publishing/components/editing/hero-asset"
import type { MediaRole } from "@/lib/hero-types"
import type { ImageSlot } from "../../model/hero-image-rows"
import { imageRoleLabels } from "./character-image-detail"

export const roleRatios: Record<MediaRole, number> = { HEAD: 1, PORTRAIT: 2 / 3, SPLASH: 16 / 9 }

/**
 * One main image as a button that opens it. A missing image keeps the role's shape as a dashed warning frame, so a
 * gap reads at a glance. `className` sizes the frame: a height for a row of slots, a width for a card cover.
 */
export function ImageSlotButton({
  slot,
  ownerName,
  className,
  inset = false,
  onOpen,
}: {
  slot: ImageSlot
  ownerName: string
  className?: string
  /** Keeps the extra count inside the frame, for a slot that fills a card which clips its edges. */
  inset?: boolean
  onOpen: () => void
}) {
  const role = imageRoleLabels[slot.role]
  const missing = !slot.main.assetId
  return (
    <button
      type="button"
      aria-label={`${role} ${ownerName}${missing ? " · chưa có" : ""}${slot.extras.length ? ` · ${slot.extras.length} ảnh bổ sung` : ""}`}
      onClick={onOpen}
      className={cn(
        "group/slot relative block shrink-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
      style={{ aspectRatio: roleRatios[slot.role] }}
    >
      {missing ? (
        <span className="flex size-full flex-col items-center justify-center gap-1 rounded-[inherit] border border-dashed border-(--aov-warning)/60 bg-(--aov-warning-soft) text-(--aov-warning) transition-colors group-hover/slot:border-(--aov-warning)">
          <ImagePlus aria-hidden className="size-4" />
        </span>
      ) : (
        <HeroAsset
          id={slot.main.assetId}
          alt=""
          frameAspectRatio={roleRatios[slot.role]}
          className="size-full rounded-[inherit] transition-opacity group-hover/slot:opacity-85"
        />
      )}
      {slot.extras.length > 0 && (
        <span
          aria-hidden
          className={cn(
            "absolute min-w-5 rounded-full border-2 border-card bg-primary px-1 text-center text-xs leading-4 font-semibold text-primary-foreground tabular-nums",
            inset ? "top-1.5 right-1.5" : "-top-1.5 -right-1.5",
          )}
        >
          +{slot.extras.length}
        </span>
      )}
    </button>
  )
}
