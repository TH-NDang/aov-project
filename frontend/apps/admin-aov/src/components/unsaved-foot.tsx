import type { ReactNode } from "react"
import { Button } from "@aov/ui/components/button"
import { Kbd } from "@aov/ui/components/kbd"
import { formatNumber } from "@/lib/text"
import "./unsaved-foot.css"

/** The foot of a sheet that is typed into: what is not saved yet, and the one button that saves all of it. */
export function UnsavedFoot({
  label,
  unit,
  count,
  waiting,
  main,
  progress,
  saving,
  onSave,
  onDrop,
  children,
}: {
  label: string
  /** What is counted, such as a cell or a translation. */
  unit: string
  count: number
  /** How many of them cannot be saved as they stand. */
  waiting: number
  /** What the button does. */
  main: string
  progress: { done: number; total: number } | null
  saving: boolean
  onSave: () => void
  onDrop: () => void
  /** What is to be known of the box being typed in. */
  children?: ReactNode
}) {
  if (!count && !saving)
    return children ? (
      <div className="usf">{children}</div>
    ) : (
      <p className="usf usf-hint type-meta">
        <Kbd className="usf-key">Enter</Kbd> sang dòng kế
      </p>
    )
  const ready = count - waiting
  return (
    <section className="usf" aria-label={label}>
      <span aria-hidden className="usf-dot" />
      <p className="type-label" role="status">
        {progress
          ? `Đang lưu ${formatNumber(progress.done)}/${formatNumber(progress.total)}`
          : `${formatNumber(count)} ${unit} chưa lưu`}
      </p>
      {waiting > 0 && !saving && <p className="type-meta">{formatNumber(waiting)} chưa đủ để lưu</p>}
      {children}
      <div className="usf-actions">
        <Button type="button" variant="ghost" disabled={saving} onClick={onDrop}>
          Bỏ
        </Button>
        <Button type="button" disabled={saving || !ready} onClick={onSave}>
          {saving ? "Đang lưu…" : ready ? `${main} ${formatNumber(ready)} ${unit}` : main}{" "}
          <Kbd className="usf-key usf-key-main">Ctrl Enter</Kbd>
        </Button>
      </div>
    </section>
  )
}
