import { useState } from "react"
import { MessageSquareText } from "lucide-react"
import { Button } from "@aov/ui/components/button"
import { BuildNote } from "@/features/builds/build-note"
import type { ChangeBuild } from "./machine-build-entry"

/** What the editor noted on the build, or the way to note something. */
export function MachineBuildNote({
  note,
  name,
  onChange,
}: {
  note: string | null
  name: string
  /** None for a reader. */
  onChange?: ChangeBuild
}) {
  const [editing, setEditing] = useState(false)
  if (!note && !editing)
    return onChange ? (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="-ml-2 w-fit text-muted-foreground"
        onClick={() => setEditing(true)}
      >
        <MessageSquareText /> Ghi chú
      </Button>
    ) : null
  return (
    <BuildNote
      note={note ?? ""}
      editing={editing}
      onEdit={onChange && (() => setEditing(true))}
      onDone={(next) => {
        setEditing(false)
        if (next !== (note ?? "")) onChange?.((now) => ({ ...now, note: next || null }), `Đã ghi chú build của ${name}`)
      }}
    />
  )
}
