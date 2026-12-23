import { itemCategoryFallback } from "@aov/ui/components/item-category-icons"
import { cn } from "@aov/ui/lib/utils"
import { WarehouseAsset as HeroAsset } from "./warehouse-view"
import { type WarehouseMetadata } from "@aov/ui/lib/warehouse-content"

export { itemCategoryFallback } from "@aov/ui/components/item-category-icons"

export function ItemCategoryIcon({
  category,
  plain,
  className,
}: {
  category: Pick<WarehouseMetadata, "code" | "iconAssetId"> | undefined
  /** Drawn in the colour of the text beside it instead of the group's own; uploaded artwork stays as it is. */
  plain?: boolean
  className?: string
}) {
  if (category?.iconAssetId)
    return (
      <HeroAsset
        id={category.iconAssetId}
        alt=""
        frameAspectRatio={1}
        className={cn("size-5 shrink-0 rounded-sm border-0 bg-transparent", className)}
      />
    )
  const Icon = itemCategoryFallback(category?.code)
  return (
    <Icon
      aria-hidden
      className={cn("size-5 shrink-0", className)}
      style={plain ? { color: "currentColor" } : undefined}
    />
  )
}
