import { useEffect, useMemo, useRef } from "react"
import { Pause, Play, Plus } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { Button } from "@aov/ui/components/button"
import { Spinner } from "@aov/ui/components/spinner"
import { dubApi, dubKeys } from "@/api/dubbing-api"
import { useIsDark } from "@/lib/theme"
import { pace, slot } from "@/model/fit"
import { loudest, readPeaks } from "@/model/peaks"
import { shortName, type Project } from "@/model/project"
import { voiceKey, voicesToMake, type Version } from "@/model/voices"
import { useFrame, useMode, usePlaying } from "@/player/use-player"
import { voiceName } from "@/settings/voices"
import { useEditor } from "./use-editor"
import "./voice-list.css"

/**
 * The voices the video was said in, each a player of the whole of it. The one that is heard is the one in use: a press on
 * another goes on in that voice from the same moment, and everything on the page follows.
 */
export function VoiceList() {
  const { versions } = useEditor()
  return (
    <ul className="dub-voices">
      {versions.map((version) => (
        <VoiceRow key={version.key} version={version} />
      ))}
    </ul>
  )
}

/** The voices the language on the page could still be said in. */
export function useVoicesToMake() {
  const { project, lang, versions } = useEditor()
  const { data: program } = useQuery({ queryKey: dubKeys.state, queryFn: dubApi.state })
  return useMemo(() => voicesToMake(program, project, lang, versions), [lang, program, project, versions])
}

/** Says so when a language has no other voice, or an empty string. */
export function useOnlyVoice() {
  const { lang, versions } = useEditor()
  const more = useVoicesToMake().some((voice) => voiceKey(voice, lang) !== versions[0]?.key)
  return more || versions.length > 1 ? "" : `Tiếng ${shortName(lang)} chỉ có giọng này`
}

export function VoiceSection() {
  const { setAddingVoice } = useEditor()
  const only = useOnlyVoice()
  const canAdd = useVoicesToMake().length > 0
  return (
    <section aria-labelledby="dub-voices">
      <header className="dub-voices-head">
        <h3 id="dub-voices">Các bản giọng</h3>
        {only && <span>{only}</span>}
        {canAdd && (
          <Button variant="ghost" size="sm" onClick={() => setAddingVoice(true)}>
            <Plus /> Thêm giọng
          </Button>
        )}
      </header>
      <VoiceList />
    </section>
  )
}

function VoiceRow({ version }: { version: Version }) {
  const { project, player, chooseVoice } = useEditor()
  const playing = usePlaying(player)
  const heard = useMode(player) === "dub" && version.inUse
  const name = voiceName(version.key)
  const some = version.takes.some(Boolean)

  function hear(from?: number) {
    if (!version.inUse) chooseVoice(version.voice)
    player.setMode("dub")
    // The player learns of the other voice when the page is drawn again.
    if (!playing || from !== undefined) requestAnimationFrame(() => player.play(from))
  }

  return (
    <li className="dub-voice" data-in-use={version.inUse}>
      <button
        type="button"
        className="dub-voice-play"
        aria-label={heard && playing ? "Dừng" : `Nghe giọng ${name}`}
        aria-pressed={version.inUse}
        disabled={!some}
        onClick={() => (heard && playing ? player.pause() : hear())}
      >
        {heard && playing ? <Pause className="fill-current" /> : <Play className="fill-current" />}
      </button>
      <span className="truncate">{name}</span>
      <VoiceWave project={project} takes={version.takes} heard={heard} onSeek={some ? hear : undefined} />
      <span className="dub-voice-state">
        <State version={version} of={project.lines.length} />
      </span>
    </li>
  )
}

function State({ version, of }: { version: Version; of: number }) {
  if (version.job) {
    return (
      <>
        <Spinner className="size-3" aria-hidden />
        {version.job.state === "waiting" ? "Đang chờ" : `${version.job.done}/${version.job.total || of}`}
      </>
    )
  }
  if (version.said < of) return `${version.said}/${of} câu`
  return version.inUse ? "Đang dùng" : `Đủ ${of} câu`
}

const BAR = 3

type WaveProps = {
  project: Project
  takes: Version["takes"]
  heard: boolean
  onSeek?: (time: number) => void
}

/** The whole video in one voice. A press goes to that moment; the timeline does the same for the keyboard. */
function VoiceWave({ project, takes, heard, onSeek }: WaveProps) {
  const { player } = useEditor()
  const canvas = useRef<HTMLCanvasElement>(null)
  const head = useRef<HTMLElement>(null)
  const dark = useIsDark()
  const { lines, duration } = project
  const spoken = useMemo(
    () =>
      lines.flatMap((line, index) => {
        const take = takes[index]
        if (!take) return []
        const quick = pace(take.duration, slot(lines, index, duration))
        return [{ start: line.start, end: line.start + take.duration / quick, quick, peaks: readPeaks(take.peaks) }]
      }),
    [duration, lines, takes],
  )
  useEffect(() => {
    const element = canvas.current!
    const draw = () => {
      const { clientWidth: width, clientHeight: height } = element
      const ratio = devicePixelRatio
      element.width = width * ratio
      element.height = height * ratio
      const pen = element.getContext("2d")!
      pen.scale(ratio, ratio)
      pen.fillStyle = getComputedStyle(element).color
      const step = (BAR * duration) / width
      for (let x = 0, from = 0; x < width; x += BAR, from += step) {
        const loud = spoken
          .filter(({ start, end }) => start < from + step && end > from)
          .map(({ start, quick, peaks }) => loudest(peaks, (from - start) * quick, (from + step - start) * quick))
        const tall = Math.max(2, Math.max(0, ...loud) * height)
        pen.fillRect(x, (height - tall) / 2, 2, tall)
      }
    }
    const watch = new ResizeObserver(draw)
    watch.observe(element)
    return () => watch.disconnect()
  }, [spoken, duration, heard, dark])
  useFrame(player, (time) => {
    if (head.current) head.current.style.left = `${(100 * time) / (duration || 1)}%`
  })
  return (
    <div
      className="dub-voice-wave"
      aria-hidden
      onClick={(event) => {
        const { left, width } = event.currentTarget.getBoundingClientRect()
        onSeek?.(((event.clientX - left) / width) * duration)
      }}
    >
      <canvas ref={canvas} />
      {heard && <i ref={head} />}
    </div>
  )
}
