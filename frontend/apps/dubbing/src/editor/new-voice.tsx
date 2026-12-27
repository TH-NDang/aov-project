import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Button } from "@aov/ui/components/button"
import { dubApi, dubKeys } from "@/api/dubbing-api"
import { Panel } from "@/lib/panel"
import { changeProject } from "@/model/edits"
import { ENGINES, follows, hasSpeakers, shortName, voiceFor, type EngineId, type VoiceChoice } from "@/model/project"
import { leftToSay } from "@/model/voices"
import { size } from "@/model/words"
import { Consent } from "@/settings/consent"
import { SpeakerPick } from "@/settings/speaker-pick"
import { ENGINE_NAMES } from "@/settings/voices"
import { useEditor } from "./use-editor"
import { useVoicesToMake } from "./voice-list"
import "@/settings/pick.css"

/** Has the video said in another voice beside the ones there are. The first voice of a language is simply that one. */
export function NewVoice({ onClose }: { onClose: () => void }) {
  const { project, lang, versions, change, chooseVoice, ask } = useEditor()
  const { data: program } = useQuery({ queryKey: dubKeys.state, queryFn: dubApi.state })
  const open = useVoicesToMake()
  const [picked, setPicked] = useState<VoiceChoice | undefined>(open[0])
  const [consent, setConsent] = useState(Boolean(project.consent))
  const first = !versions.some(({ inUse, takes }) => inUse && takes.some(Boolean))
  const lines = picked ? leftToSay(project, lang, picked) : []
  const download = (picked && voiceFor(program, picked.engine, lang)?.download) ?? 0
  const speakersOf = (engine: EngineId) => open.filter((voice) => voice.engine === engine).map(({ speaker }) => speaker)

  function make() {
    if (!picked) return
    if (consent && !project.consent) change(changeProject(project, { consent: true }))
    if (first) chooseVoice(picked)
    if (lines.length > 0) ask({ kind: "speak", lang, lines, voice: picked })
    onClose()
  }

  return (
    <Panel
      title={`${first ? "Chọn giọng" : "Thêm giọng"} tiếng ${shortName(lang)}`}
      note={first ? undefined : "Bản dịch và các bản giọng đang có vẫn giữ nguyên."}
      open
      onClose={onClose}
      foot={
        <>
          {download > 0 && (
            <span className="flex-1 text-sm text-muted-foreground">Lần đầu cần tải thêm {size(download)}</span>
          )}
          <Button disabled={!picked || (follows(picked.engine) && !consent)} onClick={make}>
            {lines.length > 0 ? `Tạo giọng ${lines.length} câu` : "Dùng giọng này"}
          </Button>
        </>
      }
    >
      <fieldset className="grid gap-2">
        <legend className="sr-only">Giọng</legend>
        {ENGINES.filter((engine) => speakersOf(engine).length > 0).map((engine) => (
          <label key={engine} className="dub-pick dub-pick-wide">
            <input
              type="radio"
              name="engine"
              className="sr-only"
              checked={picked?.engine === engine}
              onChange={() => setPicked({ engine, speaker: speakersOf(engine)[0]! })}
            />
            {ENGINE_NAMES[engine][0]}
            <span>{ENGINE_NAMES[engine][1]}</span>
          </label>
        ))}
        {picked && hasSpeakers(picked.engine, [lang]) && (
          <SpeakerPick
            value={picked.speaker}
            open={speakersOf(picked.engine)}
            onChange={(speaker) => setPicked({ ...picked, speaker })}
          />
        )}
        {picked && follows(picked.engine) && !project.consent && <Consent given={consent} onChange={setConsent} />}
      </fieldset>
    </Panel>
  )
}
