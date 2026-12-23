import { ItemCategoryIcon as View } from "@aov/ui/components/warehouse/item-category-icon"
import type { ComponentProps } from "react"
import { AdminWarehouseView } from "../catalog/warehouse-view"

/** Admin marks a group by its shape alone and leaves the colours to the game's own pictures. */
export function ItemCategoryIcon(props: ComponentProps<typeof View>) {
  return (
    <AdminWarehouseView>
      <View plain {...props} />
    </AdminWarehouseView>
  )
}
