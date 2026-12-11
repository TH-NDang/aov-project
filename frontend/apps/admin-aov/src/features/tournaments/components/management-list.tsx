import { useState, type ComponentProps, type ReactNode } from "react"
import { SearchX, SlidersHorizontal, X } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Skeleton } from "@aov/ui/components/skeleton"
import { Table, TableBody, TableCaption, TableHead, TableHeader, TableRow } from "@aov/ui/components/table"
import { cn } from "@aov/ui/lib/utils"
import { SearchField } from "@/components/search-field"
import { InfiniteScroll } from "@aov/ui/components/infinite-scroll"

export function ManagementPanel({ children }: { children: ReactNode }) {
  return <section className="@container min-w-0 overflow-hidden admin-panel">{children}</section>
}

/** The search of a list and its filters; on a phone the filters wait behind a button, so the rows start near the top. */
export function ManagementToolbar({
  search,
  onSearchChange,
  searchLabel,
  placeholder,
  onReset,
  children,
}: {
  search: string
  onSearchChange?: (value: string) => void
  searchLabel: string
  placeholder: string
  onReset?: () => void
  children: ReactNode
}) {
  // Filters already set when the list opens are in sight from the start.
  const [open, setOpen] = useState(!!onReset)
  return (
    <div className="flex flex-wrap items-center gap-2 border-b p-3 @3xl:p-4">
      {onSearchChange && (
        <SearchField
          className="min-w-0 flex-[999_1_12rem] @xl:flex-[999_1_16rem] [&_input]:rounded-md [&_input]:text-ellipsis"
          label={searchLabel}
          placeholder={placeholder}
          value={search}
          onChange={onSearchChange}
          shortcut
        />
      )}
      <Button variant="outline" className="@xl:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>
        <SlidersHorizontal aria-hidden="true" className={cn(onReset && "text-primary")} /> Bộ lọc
      </Button>
      {/* The filters move below the search together, so the search keeps its width and no filter ends up alone. */}
      <div
        className={cn(
          "w-full grid-cols-2 gap-2 @xl:grid @xl:w-auto @xl:flex-auto @xl:grid-flow-col @xl:grid-cols-none @xl:items-center [&>select]:w-full [&>select]:min-w-0 [&>select]:truncate @max-xl:[&>[data-filter]:last-of-type:nth-of-type(odd)]:col-span-2 @max-xl:[&>select:last-of-type:nth-of-type(odd)]:col-span-2",
          open ? "grid" : "hidden",
        )}
      >
        {children}
        {onReset && (
          <Button variant="ghost" size="sm" className="justify-self-start @max-xl:col-span-2" onClick={onReset}>
            <X aria-hidden="true" /> Xóa bộ lọc
          </Button>
        )}
      </div>
    </div>
  )
}

export function ManagementTable({
  label,
  columns,
  children,
}: {
  label: string
  /** `header` stands in for the label on screen, such as a box that ticks every row; the label still names it. */
  columns: { label: string; header?: ReactNode; className?: string }[]
  children: ReactNode
}) {
  return (
    <Table className="type-body table-fixed [&_td]:px-3 [&_td]:py-3 [&_td]:whitespace-normal @3xl:[&_td]:px-4">
      <TableCaption className="sr-only">{label}</TableCaption>
      <TableHeader className="bg-muted/40">
        <TableRow className="hover:bg-transparent">
          {columns.map((column) => (
            <TableHead
              key={column.label}
              className={cn("type-label px-3 text-muted-foreground @3xl:px-4", column.className)}
            >
              {column.header ?? column.label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </Table>
  )
}

export function ManagementFooter({
  count,
  total,
  noun,
  rows,
  loader,
}: {
  count: number
  total: number
  noun: string
  rows: readonly unknown[]
  loader: ComponentProps<typeof InfiniteScroll>["query"]
}) {
  return (
    <>
      <InfiniteScroll query={loader} label={`Đang tải thêm ${noun}`} />
      <div className="border-t px-3 py-3 @3xl:px-4">
        <p className="type-meta tabular-nums" role="status">
          {rows.length < count ? `${rows.length} trong ${count} ${noun}` : `${count} ${noun}`}
          {count !== total && <span> (tổng {total})</span>}
        </p>
      </div>
    </>
  )
}

export function ManagementEmpty({
  title,
  description,
  onReset,
}: {
  title: string
  description: string
  onReset?: () => void
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-5 py-14 text-center">
      <div className="mb-2 rounded-full bg-muted p-3 text-muted-foreground">
        <SearchX className="size-5" />
      </div>
      <h2 className="type-section-title">{title}</h2>
      <p className="type-body max-w-sm text-muted-foreground">{description}</p>
      {onReset && (
        <Button variant="outline" size="sm" className="mt-2" onClick={onReset}>
          Xóa bộ lọc
        </Button>
      )}
    </div>
  )
}

export function ManagementLoading() {
  return (
    <div className="space-y-4 rounded-xl border p-4" role="status" aria-label="Đang tải danh sách">
      <Skeleton className="h-9 w-64 max-w-full" />
      {[0, 1, 2, 3, 4].map((row) => (
        <Skeleton key={row} className="h-14 w-full" />
      ))}
    </div>
  )
}
