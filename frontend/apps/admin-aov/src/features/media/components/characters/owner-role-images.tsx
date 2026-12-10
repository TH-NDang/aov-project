import { Check } from "lucide-react"
import { cn } from "@aov/ui/lib/utils"
import type { MediaRole } from "@/lib/hero-types"
import type { CharacterMediaOwner } from "../../model/character-image-viewer-data"
import { CharacterMediaImage } from "./character-media-image"
import { imageRoleLabels } from "./character-image-detail"
import { MetaCount } from "@aov/ui/components/meta-facts"

/** Every image an owner keeps for one role, the main one first, as `{ assetId, label, main }`. */
export function ownerRoleImages(owner: CharacterMediaOwner, role: MediaRole) {
  const main = owner.main[role] ?? null
  const options = (owner.images[role] ?? []).filter((option) => option.assetId !== main)
  const mainLabel = owner.images[role]?.find((option) => option.assetId === main)?.label ?? null
  return [
    ...(main ? [{ assetId: main, label: mainLabel, main: true }] : []),
    ...options.map((option) => ({ assetId: option.assetId, label: option.label ?? null, main: false })),
  ]
}

/**
 * The images collected for the role being viewed, so an extra image can be opened, made the main one or taken out
 * without leaving the viewer. Left out when the main image is the only one.
 */
export function OwnerRoleImages({
  owner,
  role,
  current,
  disabled,
  onPick,
}: {
  owner: CharacterMediaOwner
  role: MediaRole
  current: string | null
  disabled: boolean
  onPick: (image: { assetId: string; label: string | null; main: boolean }) => void
}) {
  const images = ownerRoleImages(owner, role)
  if (!images.length || (images.length === 1 && images[0]!.main)) return null
  return (
    <section className="space-y-2" aria-label={`Các ảnh ${imageRoleLabels[role]} của ${owner.name}`}>
      <h3 className="type-label flex items-center gap-1.5 text-muted-foreground">
        {imageRoleLabels[role]} của {owner.name}
        <MetaCount value={images.length} />
      </h3>
      <div className="flex gap-2 overflow-x-auto pb-2" tabIndex={0}>
        {images.map((image) => (
          <button
            key={image.assetId}
            type="button"
            aria-pressed={image.assetId === current}
            aria-label={`Xem ${image.main ? "ảnh chính" : "ảnh bổ sung"} ${image.label ?? image.assetId.slice(0, 8)}`}
            disabled={disabled}
            className={cn(
              "relative grid w-20 shrink-0 justify-items-center gap-1 rounded-lg border p-1.5 text-xs transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50",
              image.assetId === current ? "border-primary bg-primary/5" : "border-border",
            )}
            onClick={() => onPick(image)}
          >
            <span className="flex h-16 w-full items-center justify-center">
              <CharacterMediaImage id={image.assetId} alt="" role={role} size="switcher" />
            </span>
            <span className={cn("truncate", image.main ? "font-medium text-(--aov-success)" : "text-muted-foreground")}>
              {image.main ? "Chính" : "Bổ sung"}
            </span>
            {image.main && (
              <Check
                aria-hidden
                strokeWidth={3}
                className="absolute top-1 right-1 size-4 rounded-full bg-(--aov-success-soft) p-0.5 text-(--aov-success)"
              />
            )}
          </button>
        ))}
      </div>
    </section>
  )
}
