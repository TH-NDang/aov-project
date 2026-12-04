import type { ComponentType } from "react"
import { cn } from "@aov/ui/lib/utils"

export interface ViewOption<T extends string> {
  value: T
  label: string
  Icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>
}

/**
 * Two or three ways of looking at the same content, such as the Wiki's way and the editor's. The pressed one is on
 * screen. With `compact`, a phone shows the icons alone where the row is short of room.
 */
export function ViewSwitch<T extends string>({
  label = "Kiểu xem",
  value,
  options,
  onChange,
  compact = false,
}: {
  label?: string
  value: T
  options: readonly ViewOption<T>[]
  onChange: (value: T) => void
  compact?: boolean
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex h-8 shrink-0 rounded-lg border bg-muted/40 p-0.5">
      {options.map(({ value: option, label: text, Icon }) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          title={text}
          onClick={() => onChange(option)}
          className={cn(
            "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
            value === option
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon aria-hidden className="size-4" />
          <span className={compact ? "sr-only sm:not-sr-only" : undefined}>{text}</span>
        </button>
      ))}
    </div>
  )
}
