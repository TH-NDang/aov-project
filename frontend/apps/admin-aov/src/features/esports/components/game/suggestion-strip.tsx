import type { ReactNode } from "react"
import type { Reference } from "@aov/community-contracts"
import { Sparkles } from "lucide-react"
import { cn } from "@aov/ui/lib/utils"
import { ReferenceIcon, chosenTile } from "./loadout-fields"

/**
 * What a part is likely to be for this hero, one press away, above the full list it is picked from. The line says where
 * the suggestions come from; `action` takes a whole set at once. A phone scrolls the row sideways.
 */
export function SuggestionStrip({
  label,
  source,
  action,
  children,
}: {
  label: string
  source: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <div
      role="group"
      aria-label={`Gợi ý ${label}`}
      data-suggestions
      className="space-y-1 rounded-lg border border-dashed bg-muted/40 p-1.5"
    >
      <p className="flex min-h-6 min-w-0 items-center gap-1.5 px-1 text-xs">
        <Sparkles size={14} className="shrink-0 text-(--aov-accent)" aria-hidden="true" />
        <span className="shrink-0 font-semibold">Gợi ý</span>
        <span className="min-w-0 truncate text-muted-foreground" title={source}>
          {source}
        </span>
        {action && <span className="ml-auto shrink-0">{action}</span>}
      </p>
      <div className="flex scrollbar-none gap-1 overflow-x-auto overscroll-x-contain">{children}</div>
    </div>
  )
}

/** One suggestion: its picture, its name and how often it was taken. */
export function SuggestionTile({
  reference,
  name = reference.name,
  note,
  pressed,
  round,
  onClick,
}: {
  reference: Reference
  name?: string
  note: string
  pressed: boolean
  round?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      data-suggested={reference.code}
      aria-pressed={pressed}
      title={`${name}, ${note}`}
      onClick={onClick}
      className={cn(
        "flex w-[72px] shrink-0 flex-col items-center gap-0.5 rounded-md px-0.5 py-1 text-center text-xs leading-tight focus-visible:outline-2 focus-visible:outline-ring",
        pressed ? chosenTile : "hover:bg-background",
      )}
    >
      <ReferenceIcon reference={reference} name={name} size={32} round={round} />
      <span className="line-clamp-2 w-full">{name}</span>
      <span className="esp-num text-muted-foreground">{note}</span>
    </button>
  )
}
