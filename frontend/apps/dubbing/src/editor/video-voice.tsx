import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { dubApi, dubKeys } from "@/api/dubbing-api"
import { changeProject } from "@/model/edits"
import { follows, hasSpeakers, speaks, type EngineId } from "@/model/project"
import { Consent } from "@/settings/consent"
import { SpeakerPick } from "@/settings/speaker-pick"
import { ENGINE_NAMES, ENGINES } from "@/settings/voices"
import { useEditor } from "./use-editor"

/** The voice this video is dubbed with. Lines the other one said keep their sound until they are said again. */
export function VideoVoice() {
  const { project, change } = useEditor()
  const { data: program } = useQuery({ queryKey: dubKeys.state, queryFn: dubApi.state })
  const [asking, setAsking] = useState<EngineId | null>(null)

  function choose(engine: EngineId) {
    const unasked = follows(engine) && !project.consent
    setAsking(unasked ? engine : null)
    if (!unasked && engine !== project.engine) change(changeProject(project, { engine }))
  }
  function agree(engine: EngineId) {
    setAsking(null)
    change(changeProject(project, { engine, consent: true }))
  }

  return (
    <section className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h3 className="text-sm font-medium">Giọng video này</h3>
        <div className="dub-choice">
          {ENGINES.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === (asking ?? project.engine)}
              disabled={!project.targets.every((lang) => speaks(program, id, lang))}
              onClick={() => choose(id)}
            >
              {ENGINE_NAMES[id][0]}
            </button>
          ))}
        </div>
      </div>
      {asking && <Consent given={false} onChange={() => agree(asking)} />}
      {!asking && hasSpeakers(project.engine, project.targets) && (
        <SpeakerPick value={project.speaker} onChange={(speaker) => change(changeProject(project, { speaker }))} />
      )}
    </section>
  )
}
