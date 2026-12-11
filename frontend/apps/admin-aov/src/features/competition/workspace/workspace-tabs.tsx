import { useRef, type ReactNode } from "react"
import { useContentTop } from "@aov/ui/hooks/use-content-top"
import { cn } from "@aov/ui/lib/utils"
import { TAB_LABELS, WORKSPACE_TABS, type WorkspaceTab } from "./model"

/** How far a tab is: a count, and whether something in it waits. */
export type TabState = { count?: string; todo?: boolean; words?: string }

/**
 * The four tabs of a tournament and, at their end, what acts on the whole of it; the row stays on screen. On a phone
 * the tabs share the width and the actions, if any, stand above them.
 */
export function WorkspaceTabs({
  tab,
  states,
  onTab,
  children,
}: {
  tab: WorkspaceTab
  states: Record<WorkspaceTab, TabState>
  onTab: (tab: WorkspaceTab) => void
  children: ReactNode
}) {
  // The row stays pinned, so another tab opens at the top of its content, just under the row.
  const row = useRef<HTMLDivElement>(null)
  useContentTop(row, tab, "after")
  return (
    <div
      ref={row}
      className="sticky top-0 z-20 -mt-1 flex items-center justify-between gap-x-4 border-b bg-background/95 backdrop-blur-sm max-md:flex-col-reverse max-md:items-stretch"
    >
      <nav className="flex min-w-0 self-end max-md:self-stretch" aria-label="Các phần của giải đấu">
        {WORKSPACE_TABS.map((id, index) => {
          const active = id === tab
          const { count, todo, words } = states[id]
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? "page" : undefined}
              aria-label={words ? `${TAB_LABELS[id]}: ${words}` : undefined}
              title={`${words ? `${words} ` : ""}(Alt+${index + 1})`}
              onClick={() => onTab(id)}
              className={cn(
                "-mb-px flex h-12 items-center gap-2 border-b-2 px-4 text-sm whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset max-md:h-11 max-md:flex-1 max-md:flex-col max-md:justify-center max-md:gap-0 max-md:px-1",
                active
                  ? "border-primary font-bold text-foreground"
                  : "border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground",
              )}
            >
              {TAB_LABELS[id]}
              {count && (
                <span
                  className={cn(
                    "text-xs font-normal tabular-nums",
                    todo ? "text-(--aov-warning)" : "text-muted-foreground",
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </nav>
      {children && <div className="flex min-h-12 items-center justify-end py-1.5">{children}</div>}
    </div>
  )
}
