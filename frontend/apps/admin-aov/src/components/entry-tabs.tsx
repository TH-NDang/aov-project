import type { ComponentType } from "react"
import { GitCompareArrows, LayoutList } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { cn } from "@aov/ui/lib/utils"

export type EntryView = "content" | "history"

const VIEWS: readonly [EntryView, ComponentType<{ className?: string }>, string][] = [
  ["content", LayoutList, "Nội dung"],
  ["history", GitCompareArrows, "Lịch sử"],
]

/**
 * Two tabs beside the name of a hero or an armory entry: its content, and its history with the version on screen. The
 * page gives the panel of a tab the id `entry-<view>`.
 */
export function EntryTabs({
  label,
  view,
  busy,
  onView,
}: {
  label: string
  view: EntryView
  busy: boolean
  onView: (view: EntryView) => void
}) {
  return (
    <div role="tablist" aria-label={label} className="flex min-w-0 gap-1 overflow-x-auto min-[900px]:ml-4">
      {VIEWS.map(([key, Icon, name]) => {
        const selected = view === key
        return (
          <Button
            key={key}
            role="tab"
            aria-selected={selected}
            aria-controls={`entry-${key}`}
            disabled={busy}
            variant="ghost"
            size="sm"
            className={cn(
              // One height at every width: the icon beside the label, the chosen tab underlined in the accent.
              "relative h-12 shrink-0 gap-1.5 rounded-b-none border-b-2 px-2.5",
              selected ? "border-primary text-primary" : "border-transparent text-muted-foreground",
            )}
            onClick={() => onView(key)}
          >
            <Icon className="hidden size-4 @min-[30rem]:block" />
            <span className="max-w-full truncate">{name}</span>
          </Button>
        )
      })}
    </div>
  )
}
