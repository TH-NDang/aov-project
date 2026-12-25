import type { ReactNode } from "react"
import { Button } from "@aov/ui/components/button"
import { Input } from "@aov/ui/components/input"
import "./draft-bar.css"

/**
 * The one place that says an entry has something the Wiki does not show yet, and where it is dropped, kept as a draft or
 * published. It stands under the entry, whichever part of it is being edited.
 */
export function DraftBar({
  label = "Thay đổi chưa xuất bản",
  state,
  unsaved,
  warning,
  onDetails,
  drop,
  why,
  note,
  onNote,
  disabled,
  children,
}: {
  label?: string
  state: string
  /** Something is only on this device so far. */
  unsaved: boolean
  /** The draft needs a look before anything can be sent. */
  warning?: boolean
  /** Shows what the draft changes; without it the state is only text. */
  onDetails?: () => void
  drop: { label: string; onClick: () => void }
  /** The reason for the change, to pick or to read, where the kind of entry keeps one. */
  why?: ReactNode
  note?: string
  /** Left out where the kind of entry keeps no note about a change. */
  onNote?: (note: string) => void
  disabled: boolean
  /** Keeping it as a draft, and publishing. */
  children: ReactNode
}) {
  const Details = onDetails ? "button" : "p"
  return (
    <div className="dbr">
      <section className="dbr-row" aria-label={label}>
        <Details className="dbr-details type-label" {...(onDetails && { title: "Xem thay đổi", onClick: onDetails })}>
          {(unsaved || warning) && <span aria-hidden className="dbr-dot" data-warning={warning || undefined} />}
          <span className="truncate">{state}</span>
        </Details>
        <Button type="button" variant="ghost" className="dbr-drop" disabled={disabled} onClick={drop.onClick}>
          {drop.label}
        </Button>
        <div className="dbr-why type-body">{why}</div>
        {onNote && (
          <Input
            className="dbr-note"
            aria-label="Ghi chú thay đổi"
            placeholder="Ghi chú (tùy chọn)"
            maxLength={500}
            value={note ?? ""}
            disabled={disabled}
            onChange={(event) => onNote(event.target.value)}
          />
        )}
        <div className="dbr-actions">{children}</div>
      </section>
    </div>
  )
}
