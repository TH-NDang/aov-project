import { createContext, use, useRef, useState, type ReactNode } from "react"
import { useLocation } from "react-router"
import { useContentTop } from "@aov/ui/hooks/use-content-top"
import { ArrowLeft, Copy, PencilLine, Plus, Search, Trash2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import { confirmAction } from "@/components/confirm-dialog"
import { RowMenu } from "../entry-controls"
import { normalize } from "@/lib/text"
import { CodeLine } from "./guide-fields"
import "./master-detail.css"

/** Whether the guide or the map on screen can be changed; without it its entries can still be opened and read. */
export const CanEdit = createContext(true)

interface ListRow {
  key: string
  index: number
  title: string
  meta?: ReactNode
  icon?: ReactNode
  warn?: boolean
}

/** The entry a link asks to open, such as the one that keeps the draft from being published. */
function useAskedEntry(onAsked: (entry: number) => void) {
  const { key, state } = useLocation()
  const asked = (state as { entry?: number } | null)?.entry
  const [seen, setSeen] = useState(key)
  if (seen !== key) {
    setSeen(key)
    if (asked !== undefined) onAsked(asked)
  }
  return asked
}

/** The entry of a list being edited: the first one, or the one a link asks for. */
export function useEntry() {
  const [selected, setSelected] = useState<number | null>(null)
  const asked = useAskedEntry(setSelected)
  return [selected ?? asked ?? 0, setSelected] as const
}

/**
 * The list of one kind of entry, grouped, with a search; the selected entry is edited beside it, each scrolling on its
 * own. Where the two do not fit side by side they take turns.
 */
export function MasterDetail({
  title,
  groups,
  selected,
  onSelect,
  onAdd,
  addLabel,
  tools,
  children,
}: {
  title: string
  groups: { key: string; label: ReactNode; rows: ListRow[] }[]
  selected: number
  onSelect: (index: number) => void
  onAdd: () => void
  addLabel: string
  /** Stands above the entries, such as a map to pick them on. */
  tools?: ReactNode
  children: ReactNode
}) {
  const canEdit = use(CanEdit)
  const [search, setSearch] = useState("")
  const [open, setOpen] = useState<boolean | null>(null)
  const asked = useAskedEntry(() => setOpen(true))
  // Another entry opens at its top.
  const detail = useRef<HTMLDivElement>(null)
  useContentTop(detail, selected)
  const needle = normalize(search.trim())
  return (
    <div className="gmd" data-open={(open ?? asked !== undefined) || undefined}>
      <section className="gmd-list" aria-label={title}>
        <div className="gmd-tools">
          <label className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-8"
              aria-label={`Tìm trong ${title.toLowerCase()}`}
              placeholder="Tìm…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={!canEdit}
            aria-label={addLabel}
            title={addLabel}
            onClick={() => {
              onAdd()
              setSearch("")
              setOpen(true)
            }}
          >
            <Plus />
          </Button>
        </div>
        {tools && <div className="px-4 pb-2">{tools}</div>}
        {groups.map((group) => {
          const rows = group.rows.filter((row) => !needle || normalize(row.title).includes(needle))
          if (!rows.length) return null
          return (
            <section key={group.key} className="gmd-group">
              <h3 className="gmd-group-name type-label">
                {group.label} <span className="type-meta">{rows.length}</span>
              </h3>
              <ul>
                {rows.map((row) => (
                  <li key={row.key}>
                    <button
                      type="button"
                      aria-current={row.index === selected || undefined}
                      onClick={() => {
                        onSelect(row.index)
                        setOpen(true)
                      }}
                      className="gmd-row type-body"
                    >
                      {row.icon}
                      <span className="grid min-w-0 flex-1">
                        <span className="truncate">{row.title || "(chưa đặt tên)"}</span>
                        {row.meta && <span className="type-meta truncate">{row.meta}</span>}
                      </span>
                      {row.warn && (
                        <span className="size-2 shrink-0 rounded-full bg-(--aov-warning)" title="Còn thiếu dữ liệu" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </section>
      <div className="gmd-entry">
        <Button type="button" variant="ghost" size="sm" className="gmd-back" onClick={() => setOpen(false)}>
          <ArrowLeft /> {title}
        </Button>
        <fieldset disabled={!canEdit} className="min-w-0">
          <div ref={detail} className="gmd-form">
            {children}
          </div>
        </fieldset>
      </div>
    </div>
  )
}

/** The selected entry's picture, name and code, with every other change to it in the "⋯" menu. */
export function DetailHeader({
  icon,
  title,
  code,
  onRename,
  onDuplicate,
  onDelete,
  deleteLabel,
}: {
  icon: ReactNode
  title: ReactNode
  code: string
  onRename: (code: string) => void
  onDuplicate: () => void
  onDelete: () => void
  deleteLabel: string
}) {
  const [renaming, setRenaming] = useState<string | null>(null)
  const editing = renaming === code
  return (
    <header className="flex flex-wrap items-center gap-3">
      {icon}
      <div className="grid min-w-0 flex-1 gap-1">
        <h2 className="type-section-title truncate">{title}</h2>
        <CodeLine
          code={code}
          onRename={onRename}
          editing={editing}
          onEditing={(open) => setRenaming(open ? code : null)}
        />
      </div>
      <RowMenu
        size="icon"
        label="Tùy chọn khác"
        actions={[
          { label: "Đổi mã", icon: <PencilLine />, onSelect: () => setRenaming(code) },
          { label: "Nhân bản", icon: <Copy />, onSelect: onDuplicate },
          {
            label: "Xóa",
            icon: <Trash2 />,
            destructive: true,
            apart: true,
            onSelect: async () => {
              if (
                await confirmAction({
                  title: deleteLabel,
                  description: "Bản đã lưu chỉ đổi khi bạn lưu.",
                  confirmLabel: "Xóa",
                })
              )
                onDelete()
            },
          },
        ]}
      />
    </header>
  )
}
