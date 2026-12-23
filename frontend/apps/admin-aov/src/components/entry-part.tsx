import { useEffect, useRef, type ReactNode } from "react"
import { Check, Pencil, Plus } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { EditOnClick } from "./edit-on-click"
import "./entry-part.css"

/**
 * One part of an entry, read or edited where it stands. The pencil, or a click on what the part says, opens its form;
 * the edit is kept as it is typed, so closing the form only puts the part back to reading.
 */
export function EntryPart({
  title,
  name = title,
  action,
  editing,
  onEdit,
  onDone,
  empty,
  first = "input, textarea, select, [contenteditable]",
  form,
  children,
}: {
  /** Left out where the part speaks for itself, such as the facts under the name. */
  title?: string
  /** What the pencil edits, when the part has no title. */
  name?: string
  action?: ReactNode
  editing: boolean
  /** None while the part cannot be edited. */
  onEdit?: () => void
  onDone: () => void
  /** It says nothing yet: a button to start it takes the place of an empty part. */
  empty?: boolean
  /** What of the form takes the focus as it opens: its first field, unless something else is asked for. */
  first?: string
  form: () => ReactNode
  children: ReactNode
}) {
  const root = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!editing || !root.current) return
    root.current.scrollIntoView?.({ block: "nearest" })
    if (!root.current.contains(document.activeElement) || document.activeElement?.matches("[data-part-done]"))
      root.current.querySelector<HTMLElement>(`[data-part-form] :is(${first})`)?.focus()
  }, [editing, first])
  const done = (
    <Button type="button" variant="outline" size="sm" data-part-done onClick={onDone}>
      <Check /> Xong
    </Button>
  )
  const pencil = onEdit && (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className="shrink-0 text-muted-foreground"
      aria-label={`Sửa ${name?.toLowerCase()}`}
      title={`Sửa ${name?.toLowerCase()}`}
      onClick={onEdit}
    >
      <Pencil />
    </Button>
  )
  if (empty && !editing)
    return (
      onEdit && (
        <Button type="button" variant="outline" size="sm" className="justify-self-start" onClick={onEdit}>
          <Plus /> {title}
        </Button>
      )
    )
  return (
    <section ref={root} className="ent-part" aria-label={name} data-editing={editing || undefined}>
      {title && (
        <header className="ent-part-head">
          <h2 className="type-section-title min-w-0 flex-1 truncate">{title}</h2>
          {action}
          {editing ? done : pencil}
        </header>
      )}
      {editing ? (
        <div data-part-form className="min-w-0 space-y-4">
          {form()}
          {!title && done}
        </div>
      ) : title ? (
        <EditOnClick onEdit={onEdit}>{children}</EditOnClick>
      ) : (
        <div className="flex min-w-0 items-start gap-2">
          <EditOnClick onEdit={onEdit} className="min-w-0 max-w-full">
            {children}
          </EditOnClick>
          {pencil}
        </div>
      )}
    </section>
  )
}
