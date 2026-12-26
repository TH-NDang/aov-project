import { useEffect, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "react-router"
import { Button } from "@aov/ui/components/button"
import { Progress } from "@aov/ui/components/progress"
import { dubApi, dubKeys } from "@/api/dubbing-api"
import { Panel } from "@/lib/panel"
import { follows, isBlocked, LANGS, shortName, speaks, type EngineId, type Lang } from "@/model/project"
import { size } from "@/model/words"
import { Consent } from "@/settings/consent"
import { ENGINE_NAMES } from "@/settings/settings-dialog"
import "./new-video-dialog.css"

/** What a new video needs before the work starts: into which languages, in whose voice, and that person's word. */
export function NewVideoDialog({ file, onClose }: { file: File; onClose: () => void }) {
  const client = useQueryClient()
  const navigate = useNavigate()
  const { data: state } = useQuery({ queryKey: dubKeys.state, queryFn: dubApi.state })
  const [targets, setTargets] = useState<Lang[]>(["en"])
  const [picked, setPicked] = useState<EngineId | null>(null)
  const engine = picked ?? (isBlocked(state, "clone") ? "near" : "clone")
  const [consent, setConsent] = useState(false)
  const [sent, setSent] = useState(0)
  const stop = useRef<AbortController>(null)
  const upload = useMutation({
    mutationFn() {
      stop.current = new AbortController()
      return dubApi.addVideo({ file, targets, engine, consent }, setSent, stop.current.signal)
    },
    onSuccess(project) {
      client.setQueryData(dubKeys.project(project.id), project)
      void navigate(`/video/${project.id}`)
    },
  })
  const chosen = targets.filter((lang) => speaks(state, engine, lang))
  const download = state?.engines.find(({ id }) => id === engine)?.download ?? 0

  function choose(next: EngineId) {
    setPicked(next)
    const able = targets.filter((lang) => speaks(state, next, lang))
    setTargets(able.length > 0 ? able : ["en"])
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
        <legend className="mb-2 text-sm font-medium">Lồng sang tiếng</legend>
        <div className="flex flex-wrap gap-2">
          {LANGS.map((lang) => (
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
          {(Object.keys(ENGINE_NAMES) as EngineId[]).map((id) => (
            <label key={id} className="dub-pick dub-pick-wide">
              <input
                type="radio"
                name="engine"
                className="sr-only"
                checked={engine === id}
                disabled={isBlocked(state, id)}
                onChange={() => choose(id)}
              />
              {ENGINE_NAMES[id][0]}
              <span>{isBlocked(state, id) ? "Windows chặn giọng này trên máy bạn." : ENGINE_NAMES[id][1]}</span>
            </label>
          ))}
        </div>
        <Consent given={consent} onChange={setConsent} aria-hidden={!follows(engine)} />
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
