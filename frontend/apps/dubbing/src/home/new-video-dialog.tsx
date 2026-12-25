import { useEffect, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "react-router"
import { Button } from "@aov/ui/components/button"
import { Checkbox } from "@aov/ui/components/checkbox"
import { Progress } from "@aov/ui/components/progress"
import { dubApi, dubKeys } from "@/api/dubbing-api"
import { Panel } from "@/lib/panel"
import { LANGS, shortName, type EngineId, type Lang } from "@/model/project"
import { size } from "@/model/words"
import { ENGINE_NAMES } from "@/settings/settings-dialog"
import "./new-video-dialog.css"

/** What a new video needs before the work starts: into which languages, in whose voice, and that person's word. */
export function NewVideoDialog({ file, onClose }: { file: File; onClose: () => void }) {
  const client = useQueryClient()
  const navigate = useNavigate()
  const { data: state } = useQuery({ queryKey: dubKeys.state, queryFn: dubApi.state })
  const [targets, setTargets] = useState<Lang[]>(["en"])
  const [engine, setEngine] = useState<EngineId>("clone")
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
  const speaks = (lang: Lang) => state?.engines.find(({ id }) => id === engine)?.languages.includes(lang) ?? true
  const chosen = targets.filter(speaks)
  const download = state?.engines.find(({ id }) => id === engine)?.download ?? 0

  function choose(next: EngineId) {
    setEngine(next)
    const able = state?.engines.find(({ id }) => id === next)?.languages ?? LANGS
    setTargets((now) => (now.some((lang) => able.includes(lang)) ? now.filter((lang) => able.includes(lang)) : ["en"]))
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
            disabled={upload.isPending || chosen.length === 0 || (engine === "clone" && !consent)}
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
                checked={targets.includes(lang) && speaks(lang)}
                disabled={!speaks(lang)}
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
                onChange={() => choose(id)}
              />
              {ENGINE_NAMES[id][0]}
              <span>{ENGINE_NAMES[id][1]}</span>
            </label>
          ))}
        </div>
        <label
          className="mt-1 flex h-6 items-center gap-2.5 text-sm aria-hidden:invisible"
          aria-hidden={engine !== "clone"}
        >
          <Checkbox checked={consent} onCheckedChange={(checked) => setConsent(checked === true)} />
          Chủ giọng đã đồng ý cho làm giọng giống họ
        </label>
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
