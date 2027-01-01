import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react"
import { Maximize2, ZoomIn, ZoomOut } from "lucide-react"
import { IconButton } from "@/lib/tip"
import { useIsDark } from "@/lib/theme"
import { retime } from "@/model/edits"
import type { Line } from "@/model/project"
import { clock } from "@/model/words"
import { useFrame } from "@/player/use-player"
import { drawTimeline, readInks } from "./timeline-draw"
import { useEditor } from "./use-editor"
import "./timeline.css"

type Part = "whole" | "start" | "end"

/** The video laid out in time, both voices back to back. A line is moved or cut to length by dragging it. */
export function Timeline({ compact = false }: { compact?: boolean }) {
  const { project, lang, player, addAt } = useEditor()
  const view = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const head = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [wanted, setWanted] = useState(compact ? 44 : 76)
  const [moved, setMoved] = useState<Line | null>(null)
  const dark = useIsDark()
  const whole = width / (project.duration || 1)
  const scale = Math.max(whole, wanted)
  const shown = useMemo(
    () => (moved ? { ...project, lines: project.lines.map((line) => (line.id === moved.id ? moved : line)) } : project),
    [moved, project],
  )

  useLayoutEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width))
    watch.observe(view.current!)
    return () => watch.disconnect()
  }, [])

  const draw = useRef(() => {})
  useLayoutEffect(() => {
    draw.current = () => {
      const [inks, left] = [readInks(canvas.current!), view.current!.scrollLeft]
      drawTimeline(canvas.current!, { project: shown, lang, left, scale, inks })
    }
    if (width) draw.current()
  }, [shown, lang, scale, width, dark])

  useFrame(player, (time) => {
    const at = time * scale
    head.current!.style.transform = `translateX(${at}px)`
    const { scrollLeft, clientWidth } = view.current!
    if (at < scrollLeft || at > scrollLeft + clientWidth * 0.92) {
      view.current!.scrollLeft = at - clientWidth * (compact ? 0.4 : 0.08)
    }
  })

  /** Another size, with the moment under the pointer (or the one being played) left where it is. */
  function zoom(next: number, at = player.time * scale - view.current!.scrollLeft) {
    const time = (view.current!.scrollLeft + at) / scale
    const kept = Math.min(Math.max(next, whole), 400)
    setWanted(kept)
    requestAnimationFrame(() => (view.current!.scrollLeft = time * kept - at))
  }
  const zoomNow = useRef(zoom)
  useEffect(() => {
    zoomNow.current = zoom
  })
  useEffect(() => {
    const element = view.current!
    // Not a React handler: those cannot stop the browser from zooming the page itself.
    const turn = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault()
        const at = event.clientX - element.getBoundingClientRect().left
        zoomNow.current(scaleOf(element) * Math.exp(-event.deltaY / 300), at)
      } else if (!event.shiftKey && Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
        event.preventDefault()
        element.scrollLeft += event.deltaY
      }
    }
    element.addEventListener("wheel", turn, { passive: false })
    return () => element.removeEventListener("wheel", turn)
  }, [])

  const timeAt = (event: { clientX: number }) =>
    (event.clientX - view.current!.getBoundingClientRect().left + view.current!.scrollLeft) / scale

  return (
    <section
      className="dub-timeline"
      aria-label="Dòng thời gian"
      style={{ "--tall": compact ? "92px" : "156px" } as CSSProperties}
    >
      <div ref={view} className="dub-timeline-view" onScroll={() => draw.current()}>
        <div
          className="dub-timeline-track"
          data-scale={scale}
          style={{ width: Math.max(width, project.duration * scale) }}
          onClick={(event) =>
            !(event.target as Element).closest(".dub-block, .dub-ruler") && player.seek(timeAt(event))
          }
          onDoubleClick={(event) =>
            !(event.target as Element).closest(".dub-block, .dub-ruler") && addAt(timeAt(event))
          }
        >
          <canvas ref={canvas} style={{ width }}>
            {["original", "outside", "dub", "over", "words", "line"].map((name) => (
              <i key={name} className={`dub-ink-${name}`} />
            ))}
          </canvas>
          <Ruler timeAt={timeAt} />
          <div aria-hidden>
            {shown.lines.map((line, index) => (
              <Block key={line.id} line={line} index={index} scale={scale} still={compact} onMove={setMoved} />
            ))}
          </div>
          <div ref={head} className="dub-playhead" />
        </div>
      </div>
      {!compact && (
        <div className="dub-zoom">
          <IconButton label="Thu nhỏ" size="icon-sm" disabled={scale <= whole} onClick={() => zoom(scale / 1.5)}>
            <ZoomOut />
          </IconButton>
          <IconButton label="Phóng to" size="icon-sm" disabled={scale >= 400} onClick={() => zoom(scale * 1.5)}>
            <ZoomIn />
          </IconButton>
          <IconButton label="Vừa cả video" size="icon-sm" disabled={scale <= whole} onClick={() => zoom(whole)}>
            <Maximize2 />
          </IconButton>
        </div>
      )}
    </section>
  )
}

const scaleOf = (view: HTMLElement) => Number((view.firstElementChild as HTMLElement).dataset.scale)

function Ruler({ timeAt }: { timeAt: (event: { clientX: number }) => number }) {
  const { project, player } = useEditor()
  const ruler = useRef<HTMLDivElement>(null)
  useFrame(player, (time) => {
    ruler.current!.setAttribute("aria-valuenow", time.toFixed(1))
    ruler.current!.setAttribute("aria-valuetext", clock(time))
  })
  return (
    <div
      ref={ruler}
      className="dub-ruler"
      role="slider"
      tabIndex={0}
      aria-label="Vị trí phát"
      aria-valuemin={0}
      aria-valuemax={project.duration}
      aria-valuenow={0}
      onKeyDown={(event) => {
        const by = { ArrowLeft: -1, ArrowRight: 1, PageDown: -10, PageUp: 10 }[event.key]
        if (!by) return
        event.preventDefault()
        player.seek(player.time + by)
      }}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        player.seek(timeAt(event))
      }}
      onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && player.seek(timeAt(event))}
    />
  )
}

type BlockProps = {
  line: Line
  index: number
  scale: number
  still: boolean
  onMove: (line: Line | null) => void
}

function Block({ line, index, scale, still, onMove }: BlockProps) {
  const { project, line: current, states, select, change } = useEditor()
  const held = useRef<{ x: number; part: Part; far: boolean } | null>(null)
  const [holding, setHolding] = useState(false)

  /** The line as it would be with the pointer where it is now, as a step to take. */
  function reach(event: PointerEvent) {
    const { x, part } = held.current!
    const by = (event.clientX - x) / scale
    const kept = project.lines[index]!
    return retime(project, line.id, kept.start + (part === "end" ? 0 : by), kept.end + (part === "start" ? 0 : by))
  }

  function grab(event: PointerEvent<HTMLDivElement>) {
    if (still || event.button !== 0 || event.pointerType === "touch") return
    event.currentTarget.setPointerCapture(event.pointerId)
    held.current = {
      x: event.clientX,
      part: ((event.target as HTMLElement).dataset.part as Part) ?? "whole",
      far: false,
    }
  }

  function drag(event: PointerEvent) {
    if (!held.current) return
    // A press that shakes a little is still a press.
    if (!held.current.far && Math.abs(event.clientX - held.current.x) < 4) return
    held.current.far = true
    setHolding(true)
    const [edit] = reach(event).forth
    if (edit?.kind === "lines") onMove(edit.lines[index]!)
  }

  function drop(event: PointerEvent) {
    const far = held.current?.far
    if (far) change(reach(event))
    held.current = null
    setHolding(false)
    onMove(null)
    if (!far) select(line.id)
  }

  const { kind } = states[index] ?? {}
  return (
    <div
      className="dub-block"
      data-chosen={line.id === current?.id}
      data-held={holding}
      data-busy={kind === "making"}
      style={{ left: line.start * scale, width: (line.end - line.start) * scale }}
      onPointerDown={grab}
      onPointerMove={drag}
      onPointerUp={still ? undefined : drop}
      onPointerCancel={() => {
        held.current = null
        setHolding(false)
        onMove(null)
      }}
      onClick={still ? () => select(line.id) : undefined}
    >
      <i data-part="start" />
      <i data-part="end" />
    </div>
  )
}
