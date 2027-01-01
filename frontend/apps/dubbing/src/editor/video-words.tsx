import { useState } from "react"
import { Button } from "@aov/ui/components/button"
import { changeProject } from "@/model/edits"
import { LANGS, shortName, usualTarget, type Lang } from "@/model/project"
import { useEditor } from "./use-editor"

/**
 * Has the whole video written down anew, as after names were added or when it was taken for another language. The dubs
 * go with the old lines, so it asks first.
 */
export function VideoWords({ onAsked }: { onAsked: () => void }) {
  const { project, jobs, change, ask } = useEditor()
  const [spoken, setSpoken] = useState<Lang | null>(null)
  if (project.lines.length === 0) return null
  const working = jobs.some((job) => job.state !== "failed")

  function writeAnew(lang: Lang) {
    if (lang !== project.spoken) {
      const others = project.targets.filter((one) => one !== lang)
      change(changeProject(project, { spoken: lang, targets: others.length > 0 ? others : [usualTarget(lang)] }))
    }
    ask({ kind: "prepare", again: true })
    onAsked()
  }

  return (
    <section className="grid gap-2">
      <div className="flex min-h-8 items-center justify-between gap-4">
        <h3 className="text-sm font-medium">Lời video này</h3>
        {!spoken && (
          <Button variant="outline" size="sm" disabled={working} onClick={() => setSpoken(project.spoken)}>
            Ghi lại
          </Button>
        )}
      </div>
      {spoken && (
        <>
          <div role="group" aria-label="Tiếng trong video" className="dub-choice justify-self-start">
            {LANGS.map((lang) => (
              <button key={lang} type="button" aria-pressed={lang === spoken} onClick={() => setSpoken(lang)}>
                {shortName(lang)}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">Bản dịch và giọng đã tạo sẽ mất.</p>
            <div className="ml-auto flex gap-1">
              <Button variant="ghost" size="sm" onClick={() => setSpoken(null)}>
                Thôi
              </Button>
              <Button size="sm" disabled={working} onClick={() => writeAnew(spoken)}>
                Ghi lại
              </Button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
