import { useEffect, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "react-router"
import { Button } from "@aov/ui/components/button"
import { Progress } from "@aov/ui/components/progress"
import { dubApi, dubKeys } from "@/api/dubbing-api"
import { Panel } from "@/lib/panel"
import {
  follows,
  hasSpeakers,
  LANGS,
  shortName,
  speaks,
  usualTarget,
  voiceFor,
  type EngineId,
  type Lang,
  type SpeakerId,
} from "@/model/project"
import { size } from "@/model/words"
import { Consent } from "@/settings/consent"
import { SpeakerPick } from "@/settings/speaker-pick"
import { ENGINE_NAMES, ENGINES, onlyFor, saidBy } from "@/settings/voices"
import "@/settings/pick.css"
import "./new-video-dialog.css"

/** What a new video needs before the work starts: from and into which languages, in whose voice, and their word. */
export function NewVideoDialog({ file, onClose }: { file: File; onClose: () => void }) {
  const client = useQueryClient()
  const navigate = useNavigate()
  const { data: state } = useQuery({ queryKey: dubKeys.state, queryFn: dubApi.state })
  const [spoken, setSpoken] = useState<Lang>("vi")
  const [targets, setTargets] = useState<Lang[]>([usualTarget("vi")])
  const [picked, setPicked] = useState<EngineId | null>(null)
  // Few narrators of a foreign video have been asked for their voice.
  const usual = spoken !== "vi" ? "light" : speaks(state, "clone", "en") ? "clone" : "near"
  const engine = picked ?? usual
  const [speaker, setSpeaker] = useState<SpeakerId>("hai-dang")
  const [consent, setConsent] = useState(false)
  const [sent, setSent] = useState(0)
  const stop = useRef<AbortController>(null)
  const upload = useMutation({
    mutationFn() {
      stop.current = new AbortController()
      return dubApi.addVideo({ file, spoken, targets: chosen, engine, speaker, consent }, setSent, stop.current.signal)
    },
    onSuccess(project) {
      client.setQueryData(dubKeys.project(project.id), project)
      void navigate(`/video/${project.id}`)
    },
  })
  const chosen = targets.filter((lang) => speaks(state, engine, lang))
  const needed = new Set(chosen.map((lang) => voiceFor(state, engine, lang)))
  const download = [...needed].reduce((whole, voice) => whole + (voice?.download ?? 0), 0)

  function choose(next: EngineId) {
    setPicked(next)
    const able = targets.filter((lang) => speaks(state, next, lang))
    setTargets(able.length > 0 ? able : saidBy(state, next, spoken).slice(0, 1))
  }

  function chooseSpoken(next: Lang) {
    setSpoken(next)
    setTargets([usualTarget(next)])
    setPicked(null)
  }

  function close() {
    stop.current?.abort()
    onClose()
  }

  return (
    <Panel
      title={file.name}
      open
      onClose={close}
      foot={
        <>
          {upload.isPending ? (
            <Progress value={sent * 100} aria-label="Đang chép video" className="h-1 flex-1" />
          ) : (
            download > 0 && (
              <span className="flex-1 text-sm text-muted-foreground">Lần đầu cần tải thêm {size(download)}</span>
            )
          )}
          <Button
            disabled={upload.isPending || chosen.length === 0 || (follows(engine) && !consent)}
            onClick={() => upload.mutate()}
          >
            Bắt đầu
          </Button>
        </>
      }
    >
      <Preview file={file} />
      <fieldset className="grid gap-2" disabled={upload.isPending}>
        <legend className="mb-2 text-sm font-medium">Tiếng trong video</legend>
        <div className="dub-picks">
          {LANGS.map((lang) => (
            <label key={lang} className="dub-pick">
              <input
                type="radio"
                name="spoken"
                className="sr-only"
                checked={spoken === lang}
                onChange={() => chooseSpoken(lang)}
              />
              {shortName(lang)}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="grid gap-2" disabled={upload.isPending}>
        <legend className="mb-2 text-sm font-medium">Lồng sang tiếng</legend>
        <div className="dub-picks">
          {LANGS.filter((lang) => lang !== spoken).map((lang) => (
            <label key={lang} className="dub-pick">
              <input
                type="checkbox"
                className="sr-only"
                checked={chosen.includes(lang)}
                disabled={!speaks(state, engine, lang)}
                onChange={(event) =>
                  setTargets((now) => (event.target.checked ? [...now, lang] : now.filter((one) => one !== lang)))
                }
              />
              {shortName(lang)}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="grid gap-2" disabled={upload.isPending}>
        <legend className="mb-2 text-sm font-medium">Giọng</legend>
        <div className="grid gap-2">
          {ENGINES.filter((id) => !state || LANGS.some((lang) => lang !== spoken && voiceFor(state, id, lang))).map(
            (id) => {
              const langs = saidBy(state, id, spoken)
              return (
                <label key={id} className="dub-pick dub-pick-wide">
                  <input
                    type="radio"
                    name="engine"
                    className="sr-only"
                    checked={engine === id}
                    disabled={langs.length === 0}
                    onChange={() => choose(id)}
                  />
                  {ENGINE_NAMES[id][0]}
                  <span>
                    {langs.length === 0
                      ? "Windows chặn giọng này trên máy bạn."
                      : `${ENGINE_NAMES[id][1]}${onlyFor(langs)}`}
                  </span>
                </label>
              )
            },
          )}
        </div>
        {hasSpeakers(engine, chosen) ? (
          <SpeakerPick value={speaker} onChange={setSpeaker} />
        ) : (
          <Consent given={consent} onChange={setConsent} aria-hidden={!follows(engine)} />
        )}
      </fieldset>
    </Panel>
  )
}

function Preview({ file }: { file: File }) {
  const video = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    video.current!.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  // A kind of file the browser cannot show leaves the plain dark frame.
  return <video ref={video} className="dub-new-video" controls muted playsInline preload="metadata" />
}
