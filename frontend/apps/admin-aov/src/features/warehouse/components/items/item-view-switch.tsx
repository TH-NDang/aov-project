import { Columns3, List } from "lucide-react"
import type { ItemLayout } from "@aov/ui/lib/item-layout"
import { ViewSwitch, type ViewOption } from "@/components/view-switch"

const OPTIONS: ViewOption<ItemLayout>[] = [
  { value: "shop", label: "Sơ đồ", Icon: Columns3 },
  { value: "list", label: "Danh sách", Icon: List },
]

/** Board or list, as on the Wiki: the board where there is room for its three columns, the list on a phone. */
export function ItemViewSwitch({ layout, onChange }: { layout: ItemLayout; onChange: (layout: ItemLayout) => void }) {
  return <ViewSwitch value={layout} options={OPTIONS} onChange={onChange} compact />
}
