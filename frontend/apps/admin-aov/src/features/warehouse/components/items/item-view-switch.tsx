import { Columns3, List } from "lucide-react"
import type { ItemLayout } from "@aov/ui/lib/item-layout"
import { cn } from "@aov/ui/lib/utils"

/** Board or list, as on the Wiki: the board where there is room for its three columns, the list on a phone. */
export function ItemViewSwitch({ layout, onChange }: { layout: ItemLayout; onChange: (layout: ItemLayout) => void }) {
  const options = [
    { value: "shop" as const, label: "Sơ đồ", Icon: Columns3 },
    { value: "list" as const, label: "Danh sách", Icon: List },
  ]
  return (
    <div role="group" aria-label="Kiểu xem" className="inline-flex h-8 shrink-0 rounded-lg border bg-muted/40 p-0.5">
      {options.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={layout === value}
          title={label}
          onClick={() => onChange(value)}
          className={cn(
            "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
            layout === value
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon aria-hidden className="size-4" />
          {/* Icons alone on a phone, where the row is short of room. */}
          <span className="sr-only sm:not-sr-only">{label}</span>
        </button>
      ))}
    </div>
  )
}
