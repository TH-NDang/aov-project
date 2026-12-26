import { Button } from "@aov/ui/components/button"
import { confirmLine } from "@/model/edits"
import type { Line } from "@/model/project"
import { useEditor } from "./use-editor"

/** The words of a line that were guessed at, to be listened to again. Writing the line over settles them as well. */
export function UnsureWords({ line }: { line: Line }) {
  const { project, change, playOriginal } = useEditor()
  if (!line.unsure?.length) return null
  return (
    <div className="dub-unsure">
      <UnsureNote line={line} />
      <Button variant="ghost" size="sm" onClick={() => playOriginal(line.id)}>
        Nghe
      </Button>
      <Button variant="ghost" size="sm" onClick={() => change(confirmLine(project, line.id))}>
        Đúng rồi
      </Button>
    </div>
  )
}

export function UnsureNote({ line }: { line: Line }) {
  return line.unsure?.length ? <span className="dub-unsure-note">Chưa chắc: {line.unsure.join(", ")}</span> : null
}
