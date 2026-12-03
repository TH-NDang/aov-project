import { useWarehouseText } from "./warehouse-view"
import { useState } from "react"
import { ArrowLeftRight } from "lucide-react"
import { cn } from "@aov/ui/lib/utils"
import { WarehouseAsset as HeroAsset } from "./warehouse-view"
import { warehouseText, type SpellContent } from "@aov/ui/lib/warehouse-content"

export function SpellArtwork({
  iconAssetId,
  states = [],
  defaultStateKey,
  name,
  locale,
  preview = false,
  card = false,
}: {
  iconAssetId: string | null
  states?: SpellContent["states"]
  defaultStateKey?: string | null
  name: string
  locale: string
  preview?: boolean
  card?: boolean
}) {
  const t = useWarehouseText()
  const [selectedKey, setSelectedKey] = useState(defaultStateKey ?? states[0]?.key)
  const index = Math.max(
    0,
    states.findIndex((state) => state.key === selectedKey),
  )
  const selected = states.length > 1 ? states[index] : undefined
  const next = selected && states[(index + 1) % states.length]
  const selectedName = (selected && warehouseText(selected.translations, locale)?.name) || name
  const nextName = next && (warehouseText(next.translations, locale)?.name || next.key)
  return (
    <div
      className={cn("min-w-0", card ? "shrink-0" : selected && "w-20 space-y-0.5")}
      role={selected && "group"}
      aria-label={selected && t("Các trạng thái phụ trợ", "Talent states")}
    >
      <div className={cn("grid place-items-center", card && "size-12")}>
        {selected && next ? (
          <div className="relative size-12">
            <div className="absolute top-0 right-0 opacity-75">
              <HeroAsset
                id={next.iconAssetId}
                alt={nextName}
                frameAspectRatio={1}
                preview={preview}
                className="size-8 rounded-full border-2 border-background bg-card"
              />
            </div>
            <div className="absolute bottom-1 left-0">
              <HeroAsset
                id={selected.iconAssetId}
                alt={selectedName}
                frameAspectRatio={1}
                preview={preview}
                className="size-10 rounded-full border-2 border-background bg-card"
              />
            </div>
            <button
              type="button"
              aria-label={`${t("Chuyển sang", "Switch to")} ${nextName}`}
              title={`${t("Chuyển sang", "Switch to")} ${nextName}`}
              onClick={() => setSelectedKey(next.key)}
              className="absolute right-0 bottom-0 z-20 grid size-6 cursor-pointer place-items-center rounded-full border bg-background text-muted-foreground shadow-sm transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <ArrowLeftRight aria-hidden className="size-3" />
            </button>
          </div>
        ) : (
          <HeroAsset
            id={iconAssetId}
            alt={name}
            frameAspectRatio={1}
            preview={preview}
            className={cn("shrink-0 rounded-full border bg-transparent", card ? "size-12" : "size-10")}
          />
        )}
      </div>
      {/* A card names the talent beside its art; only the small art of a header names the chosen state under it. */}
      {!card && selected && (
        <span
          aria-live="polite"
          title={selectedName}
          className="block truncate text-center text-xs leading-3 text-muted-foreground"
        >
          {selectedName}
        </span>
      )}
    </div>
  )
}
