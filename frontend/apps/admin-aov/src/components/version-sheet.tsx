import type { ReactNode } from "react"
import { History } from "lucide-react"
import { DropdownMenuItem } from "@aov/ui/components/dropdown-menu"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@aov/ui/components/sheet"
import { cn } from "@aov/ui/lib/utils"

/** What the version list reads of a version: heroes, the four warehouse catalogs and the game modes share it. */
interface VersionRow {
  id: string
  revisionNo: number
  state: "DRAFT" | "PUBLISHED" | "DISCARDED"
  /** Left out by what does not follow a ruleset, such as a game mode. */
  rulesetId?: string
  /** Said under its state, such as when it was saved and why. */
  detail?: ReactNode
}

export const VERSION_STATES: Record<VersionRow["state"], string> = {
  DRAFT: "Bản nháp",
  PUBLISHED: "Đã xuất bản",
  DISCARDED: "Đã hủy",
}

/** The row of a ⋯ menu that names the version on screen and opens the list of versions. */
export function VersionMenuItem({
  revision,
  disabled,
  onOpen,
}: {
  revision: VersionRow
  disabled?: boolean
  onOpen: () => void
}) {
  return (
    <DropdownMenuItem
      disabled={disabled}
      className="gap-2"
      aria-label="Phiên bản dữ liệu"
      data-revision={revision.id}
      onSelect={onOpen}
    >
      <History />
      <span className="min-w-0 flex-1 truncate">Phiên bản #{revision.revisionNo}</span>
      <span className="type-meta shrink-0">{VERSION_STATES[revision.state]}</span>
    </DropdownMenuItem>
  )
}

/**
 * Every version of an entry, newest first as the server lists them, one large row each. A sheet rather than a menu, so
 * it reads well on a phone, where it rises from the bottom.
 */
export function VersionSheet({
  open,
  onOpenChange,
  revision,
  revisions,
  rulesets,
  selectedId,
  disabled,
  onChoose,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  revision: VersionRow
  revisions: VersionRow[] | undefined
  /** Named when the versions span several rulesets, so a row says which one it belongs to. */
  rulesets?: { id: string; code: string }[]
  selectedId: string
  disabled: boolean
  onChoose: (revisionId: string) => void
}) {
  const rows = revisions ?? [revision]
  const manyRulesets = new Set(rows.map((row) => row.rulesetId)).size > 1
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" fitContent className="w-full gap-0 overflow-y-auto sm:max-w-sm">
        <SheetHeader className="border-b pr-12">
          <SheetTitle className="type-section-title">Phiên bản dữ liệu</SheetTitle>
          <SheetDescription className="type-meta">Chọn phiên bản để xem; bản nháp là nơi sửa.</SheetDescription>
        </SheetHeader>
        <div role="radiogroup" aria-label="Phiên bản dữ liệu" className="grid gap-1 p-2">
          {rows.map((row) => {
            const checked = row.id === selectedId
            return (
              <button
                key={row.id}
                type="button"
                role="radio"
                aria-checked={checked}
                data-revision={row.id}
                disabled={disabled}
                className={cn(
                  "flex min-h-12 min-w-0 items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
                  checked ? "bg-primary/10" : "hover:bg-muted",
                )}
                onClick={() => {
                  onChoose(row.id)
                  onOpenChange(false)
                }}
              >
                <span className={cn("type-label w-8 shrink-0 tabular-nums", checked && "text-primary")}>
                  #{row.revisionNo}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("type-body block truncate", checked && "font-semibold text-primary")}>
                    {VERSION_STATES[row.state]}
                  </span>
                  {row.detail && <span className="type-meta block break-words">{row.detail}</span>}
                </span>
                {manyRulesets && (
                  <span className="type-meta shrink-0">
                    {rulesets?.find((item) => item.id === row.rulesetId)?.code ?? "Bộ quy tắc khác"}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </SheetContent>
    </Sheet>
  )
}
