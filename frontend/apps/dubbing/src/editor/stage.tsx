import { useRef, type CSSProperties } from "react"
import { Pause, Play, SkipBack, SkipForward, Volume2 } from "lucide-react"
import { mediaUrl } from "@/api/dubbing-api"
import { IconButton, Tip } from "@/lib/tip"
import { changeProject } from "@/model/edits"
import { clock } from "@/model/words"
import { useFrame, useMode, usePlaying } from "@/player/use-player"
import { useEditor } from "./use-editor"
import "./stage.css"

/** The picture, and the buttons that play it. */
export function Stage({ compact = false }: { compact?: boolean }) {
  const { project, player, video, bed, step } = useEditor()
  const playing = usePlaying(player)
  return (
    <section className="dub-stage" aria-label="Xem thử">
      <div className="dub-stage-picture" style={{ aspectRatio: `${project.width} / ${project.height}` }}>
        <video
          ref={video}
          src={project.play ? mediaUrl(project.id, "play") : undefined}
          poster={project.play ? mediaUrl(project.id, "poster") : undefined}
          preload="auto"
          playsInline
          muted
          onClick={() => player.toggle()}
        />
        <audio ref={bed} src={project.lines.length ? mediaUrl(project.id, "bed") : undefined} preload="auto" />
      </div>
      <div className="dub-transport">
        <div className="flex">
          {!compact && (
            <IconButton label="Câu trước" keys="↑" className="max-[1179px]:hidden" onClick={() => step(-1)}>
              <SkipBack />
            </IconButton>
          )}
          <IconButton
            label={playing ? "Dừng" : "Phát"}
            keys="Space"
            disabled={!project.play}
            onClick={() => player.toggle()}
          >
            {playing ? <Pause className="fill-current" /> : <Play className="fill-current" />}
          </IconButton>
          {!compact && (
            <IconButton label="Câu sau" keys="↓" className="max-[1179px]:hidden" onClick={() => step(1)}>
              <SkipForward />
            </IconButton>
          )}
        </div>
        <Clock />
        {!compact && <BedVolume />}
        <ModeChoice />
      </div>
    </section>
  )
}

function Clock() {
  const { project, player } = useEditor()
  const shown = useRef<HTMLSpanElement>(null)
  useFrame(player, (time) => {
    const text = clock(time)
    if (shown.current && shown.current.textContent !== text) shown.current.textContent = text
  })
  return (
    <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
      <span ref={shown} className="text-foreground">
        0:00
      </span>
      {` / ${clock(project.duration)}`}
    </span>
  )
}

function ModeChoice() {
  const { player } = useEditor()
  const mode = useMode(player)
  return (
    <div className="dub-choice" role="group" aria-label="Nghe">
      <button type="button" aria-pressed={mode === "dub"} onClick={() => player.setMode("dub")}>
        Bản lồng
      </button>
      <button type="button" aria-pressed={mode === "original"} onClick={() => player.setMode("original")}>
        Gốc
      </button>
    </div>
  )
}

export function BedVolume() {
  const { project, change } = useEditor()
  return (
    <Tip label="Nhạc và tiếng game">
      <label className="flex max-w-full items-center gap-2 justify-self-end text-muted-foreground">
        <Volume2 className="size-4 shrink-0" />
        <input
          type="range"
          className="dub-slider"
          aria-label="Âm lượng nhạc và tiếng game"
          min={0}
          max={1.5}
          step={0.05}
          value={project.bed}
          style={{ "--share": `${(project.bed / 1.5) * 100}%` } as CSSProperties}
          onChange={(event) => change(changeProject(project, { bed: Number(event.target.value) }, "bed"))}
        />
      </label>
    </Tip>
  )
}
