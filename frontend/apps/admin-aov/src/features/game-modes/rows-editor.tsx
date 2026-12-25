import type { ReactNode } from "react"
import { ArrowDown, ArrowUp, Copy, ListPlus, Plus, Trash2 } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { confirmAction } from "@/components/confirm-dialog"
import { RowMenu } from "./entry-controls"
import "./rows-editor.css"

/** Rows edited in place, with one ready to be filled in while there are none; the "⋯" moves, copies or removes a row. */
export function RowsEditor<T>({
  rows,
  empty,
  onChange,
  render,
}: {
  rows: T[]
  empty: T
  onChange: (rows: T[]) => void
  render: (row: T, update: (row: T) => void) => ReactNode
}) {
  const shown = rows.length ? rows : [empty]
  const insert = (at: number, row: T) => onChange([...shown.slice(0, at), row, ...shown.slice(at)])
  const move = (at: number, target: number) => {
    const next = [...shown]
    ;[next[at], next[target]] = [next[target], next[at]]
    onChange(next)
  }
  const remove = async (at: number) => {
    const sure = await confirmAction({
      title: `Xóa dòng ${at + 1}?`,
      description: "Bản đã lưu chỉ đổi khi bạn lưu.",
      confirmLabel: "Xóa",
    })
    if (sure) onChange(shown.filter((_, index) => index !== at))
  }
  return (
    <div className="grid gap-3">
      {shown.map((row, at) => (
        <div key={at} className="flex items-start gap-2">
          <span className="type-meta w-5 shrink-0 py-2 text-end">{at + 1}</span>
          <div className="min-w-0 flex-1">
            {render(row, (next) => onChange(shown.map((other, index) => (index === at ? next : other))))}
          </div>
          <RowMenu
            label={`Tùy chọn cho dòng ${at + 1}`}
            size="icon"
            actions={[
              { label: "Lên trên", icon: <ArrowUp />, disabled: at === 0, onSelect: () => move(at, at - 1) },
              {
                label: "Xuống dưới",
                icon: <ArrowDown />,
                disabled: at === shown.length - 1,
                onSelect: () => move(at, at + 1),
              },
              { label: "Thêm dòng bên dưới", icon: <ListPlus />, onSelect: () => insert(at + 1, empty) },
              { label: "Nhân bản", icon: <Copy />, onSelect: () => insert(at + 1, structuredClone(row)) },
              {
                label: "Xóa dòng",
                icon: <Trash2 />,
                destructive: true,
                apart: true,
                onSelect: () => remove(at),
              },
            ]}
          />
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="ms-7 justify-self-start"
        onClick={() => onChange([...shown, empty])}
      >
        <Plus /> Thêm
      </Button>
    </div>
  )
}
