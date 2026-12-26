import { useState } from "react"
import { Button } from "@aov/ui/components/button"
import { useEditor } from "./use-editor"

/** Has the whole video written down anew, as after names were added. The dubs go with the old lines, so it asks first. */
export function VideoWords({ onAsked }: { onAsked: () => void }) {
  const { project, jobs, ask } = useEditor()
  const [sure, setSure] = useState(false)
  if (project.lines.length === 0) return null
  const working = jobs.some((job) => job.state !== "failed")
  return (
    <section className="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div>
        <h3 className="text-sm font-medium">Lời video này</h3>
        {sure && <p className="text-sm text-muted-foreground">Bản dịch và giọng đã tạo sẽ mất.</p>}
      </div>
      {sure ? (
        <div className="ml-auto flex gap-1">
          <Button variant="ghost" size="sm" onClick={() => setSure(false)}>
            Thôi
          </Button>
          <Button
            size="sm"
            disabled={working}
            onClick={() => {
              ask({ kind: "prepare", again: true })
              onAsked()
            }}
          >
            Ghi lại
          </Button>
        </div>
      ) : (
        <Button variant="outline" size="sm" disabled={working} onClick={() => setSure(true)}>
          Ghi lại
        </Button>
      )}
    </section>
  )
}
