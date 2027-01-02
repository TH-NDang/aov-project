import { Textarea } from "@aov/ui/components/textarea"
import { EditOnClick } from "@/components/edit-on-click"

/** What an editor noted on a build: changed by pressing it, kept once the field is left, dropped with Escape. */
export function BuildNote({
  note,
  editing,
  onEdit,
  onDone,
}: {
  note: string
  editing: boolean
  onEdit?: () => void
  onDone: (note: string) => void
}) {
  if (!editing)
    return note ? (
      <EditOnClick onEdit={onEdit} className="type-body text-muted-foreground">
        {note}
      </EditOnClick>
    ) : null
  return (
    <Textarea
      autoFocus
      rows={2}
      aria-label="Ghi chú"
      defaultValue={note}
      onFocus={(event) => event.target.setSelectionRange(note.length, note.length)}
      onBlur={(event) => onDone(event.target.value.trim())}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.currentTarget.value = note
        if (event.key !== "Escape" && !(event.key === "Enter" && (event.ctrlKey || event.metaKey))) return
        event.stopPropagation()
        event.currentTarget.blur()
      }}
    />
  )
}
