import { useEffect, useEffectEvent, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "react-router"
import { Button } from "@aov/ui/components/button"
import { Progress } from "@aov/ui/components/progress"
import { Spinner } from "@aov/ui/components/spinner"
import { dubApi, dubKeys, type Guess } from "@/api/dubbing-api"
import { Panel } from "@/lib/panel"
import { showFailure } from "@/lib/show-failure"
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
  ENGINES,
} from "@/model/project"
import { size } from "@/model/words"
import { Consent } from "@/settings/consent"
import { SpeakerPick } from "@/settings/speaker-pick"
import { ENGINE_NAMES, onlyFor, saidBy } from "@/settings/voices"
import "@/settings/pick.css"
import "./new-video-dialog.css"

/**
 * What a new video needs before the work starts: from and into which languages, in whose voice, and their word. The file
 * is sent meanwhile, so that its language is known by the time the rest is chosen.
 */
export function NewVideoDialog({ file, onClose }: { file: File; onClose: () => void }) {
  const client = useQueryClient()
  const navigate = useNavigate()
  const { data: state } = useQuery({ queryKey: dubKeys.state, queryFn: dubApi.state })
  const [said, setSaid] = useState<Lang | null>(null)
  const [targets, setTargets] = useState<Lang[] | null>(null)
  const [picked, setPicked] = useState<EngineId | null>(null)
  const [speaker, setSpeaker] = useState<SpeakerId>("hai-dang")
  const [consent, setConsent] = useState(false)
  const { sent, sending, video, guess, listening } = useSentVideo(file, said === null, onClose)

  const spoken = said ?? guess?.spoken ?? null
  // Few narrators of a foreign video have been asked for their voice.
  const usual = spoken !== "vi" ? "light" : speaks(state, "clone", "en") ? "clone" : "near"
  const engine = picked ?? usual
  const wanted = targets ?? (spoken ? [usualTarget(spoken)] : [])
  const chosen = wanted.filter((lang) => speaks(state, engine, lang))
  const needed = new Set(chosen.map((lang) => voiceFor(state, engine, lang)))
  const download = [...needed].reduce((whole, voice) => whole + (voice?.download ?? 0), 0)
  const start = useMutation({
    mutationFn: async (from: Lang) =>
      dubApi.addVideo({
        video: await video(),
        name: file.name.replace(/\.[^.]*$/, "").slice(0, 200),
        spoken: from,
        targets: chosen,
        engine,
        speaker,
        consent,
      }),
    onSuccess(project) {
      client.setQueryData(dubKeys.project(project.id), project)
      void navigate(`/video/${project.id}`)
    },
  })

  function choose(next: EngineId) {
    setPicked(next)
    const able = wanted.filter((lang) => speaks(state, next, lang))
    if (spoken) setTargets(able.length > 0 ? able : saidBy(state, next, spoken).slice(0, 1))
  }

  function chooseSpoken(next: Lang) {
    setSaid(next)
    setTargets(null)
    setPicked(null)
  }

  function close() {
    if (!start.isPending && !sending) void video().then(dubApi.dropVideo)
    onClose()
  }

  return (
    <Panel
      title={file.name}
      open
      onClose={close}
      foot={
        <>
          {sending ? (
            <Progress value={sent * 100} aria-label="Đang chép video" className="dub-late h-1 flex-1" />
          ) : (
            download > 0 && (
              <span className="flex-1 text-sm text-muted-foreground">Lần đầu cần tải thêm {size(download)}</span>
            )
          )}
          <Button
            disabled={!spoken || start.isPending || chosen.length === 0 || (follows(engine) && !consent)}
            onClick={() => spoken && start.mutate(spoken)}
          >
            Bắt đầu
          </Button>
        </>
      }
    >
      <Preview file={file} />
      <fieldset className="grid gap-2" disabled={start.isPending}>
        <legend className="mb-2 flex w-full items-center justify-between gap-4 text-sm font-medium">
          Tiếng trong video
          <span role="status" className="flex items-center gap-1.5 font-normal text-muted-foreground">
            {!said && <HeardNote guess={guess} listening={listening} download={state?.tongue.download ?? 0} />}
          </span>
        </legend>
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
      <fieldset className="grid gap-2" disabled={!spoken || start.isPending}>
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
                  setTargets(event.target.checked ? [...wanted, lang] : wanted.filter((one) => one !== lang))
                }
              />
              {shortName(lang)}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="grid gap-2" disabled={!spoken || start.isPending}>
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
                    checked={spoken !== null && engine === id}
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

/** Sends the file at once and, unless the person has already said it, asks what is spoken in it. */
function useSentVideo(file: File, unsaid: boolean, onRefused: () => void) {
  const client = useQueryClient()
  const [sent, setSent] = useState(0)
  const sending = {
    queryKey: ["sent-video", file.name, file.size, file.lastModified],
    queryFn: ({ signal }: { signal: AbortSignal }) => dubApi.sendVideo(file, setSent, signal),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  }
  const video = useQuery(sending)
  const id = video.data?.id
  const heard = useQuery({
    queryKey: ["spoken", id],
    queryFn: () => dubApi.recognise(id!),
    enabled: id !== undefined && unsaid,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  })
  const refused = useEffectEvent((error: Error) => {
    showFailure(error)
    onRefused()
  })
  useEffect(() => {
    if (video.error) refused(video.error)
  }, [video.error])
  return {
    sent,
    sending: video.isPending,
    video: async () => (await client.ensureQueryData(sending)).id,
    guess: heard.data,
    listening: unsaid && !heard.isFetched,
  }
}

type HeardNoteProps = { guess?: Guess; listening: boolean; download: number }

/** How the language came to be chosen, as long as nobody chose it. */
function HeardNote({ guess, listening, download }: HeardNoteProps) {
  if (listening) {
    return (
      <>
        <Spinner className="size-3.5" aria-hidden />
        {download > 0 ? `Đang tải bộ nhận biết ${size(download)}` : "Đang nhận biết…"}
      </>
    )
  }
  if (!guess?.spoken) return "Chưa nhận ra, bạn chọn giúp"
  return guess.sure ? "Tự nhận biết" : "Chưa chắc, bạn xem lại"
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
