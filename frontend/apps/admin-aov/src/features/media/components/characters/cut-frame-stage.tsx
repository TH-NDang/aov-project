import { useRef, type KeyboardEvent, type PointerEvent } from "react"
import { frameAround, frameCentre, type CutFrame, type PictureSize } from "../../model/portrait-cut"

const percent = (part: number, whole: number) => `${(part / whole) * 100}%`

/**
 * The picture to cut from with the frame over it. Dragging moves the frame; pressing outside it brings the frame
 * there first. Arrow keys move it, + and - change its size.
 */
export function CutFrameStage({
  url,
  source,
  frame,
  disabled,
  onChange,
}: {
  url: string
  source: PictureSize
  frame: CutFrame
  disabled?: boolean
  onChange: (frame: CutFrame) => void
}) {
  const drag = useRef<{ x: number; y: number; ratio: number; from: CutFrame } | null>(null)

  function start(event: PointerEvent<HTMLDivElement>) {
    if (disabled) return
    const box = event.currentTarget.getBoundingClientRect()
    const ratio = source.width / box.width
    const x = (event.clientX - box.left) * ratio
    const y = (event.clientY - box.top) * ratio
    const inside = x >= frame.left && x <= frame.left + frame.width && y >= frame.top && y <= frame.top + frame.height
    const from = inside ? frame : frameAround({ x, y }, frame.height, source)
    if (!inside) onChange(from)
    drag.current = { x: event.clientX, y: event.clientY, ratio, from }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (!current) return
    const centre = frameCentre(current.from)
    onChange(
      frameAround(
        {
          x: centre.x + (event.clientX - current.x) * current.ratio,
          y: centre.y + (event.clientY - current.y) * current.ratio,
        },
        current.from.height,
        source,
      ),
    )
  }
  function keys(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return
    const step = (event.shiftKey ? 0.05 : 0.01) * source.width
    const centre = frameCentre(frame)
    const moves: Record<string, [number, number, number]> = {
      ArrowLeft: [-step, 0, 1],
      ArrowRight: [step, 0, 1],
      ArrowUp: [0, -step, 1],
      ArrowDown: [0, step, 1],
      "+": [0, 0, 1.05],
      "=": [0, 0, 1.05],
      "-": [0, 0, 1 / 1.05],
    }
    const change = moves[event.key]
    if (!change) return
    event.preventDefault()
    onChange(frameAround({ x: centre.x + change[0], y: centre.y + change[1] }, frame.height * change[2], source))
  }

  return (
    <div
      role="group"
      tabIndex={disabled ? -1 : 0}
      aria-label="Khung cắt trên ảnh bìa. Kéo để dời, phím mũi tên để dời, phím + và - để đổi cỡ."
      aria-description={`Khung ${frame.width} × ${frame.height} điểm ảnh, cách trái ${frame.left}, cách trên ${frame.top}`}
      className="relative w-full cursor-move touch-none overflow-hidden rounded-lg bg-muted select-none focus-visible:outline-2 focus-visible:outline-ring aria-disabled:cursor-default"
      aria-disabled={disabled}
      style={{ aspectRatio: `${source.width} / ${source.height}` }}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={keys}
    >
      <img src={url} alt="" className="absolute inset-0 size-full" draggable={false} />
      <span
        aria-hidden="true"
        className="absolute rounded-sm border-2 border-white shadow-[0_0_0_9999px_rgb(0_0_0/55%)]"
        style={{
          left: percent(frame.left, source.width),
          top: percent(frame.top, source.height),
          width: percent(frame.width, source.width),
          height: percent(frame.height, source.height),
        }}
      />
    </div>
  )
}

/** What the frame will look like once cut, at the size of `box`. */
export function CutPreview({
  url,
  source,
  frame,
  overlay,
}: {
  url: string
  source: PictureSize
  frame: CutFrame
  overlay?: string
}) {
  return (
    <span className="relative block size-full overflow-hidden">
      <img
        src={url}
        alt=""
        draggable={false}
        className="absolute max-w-none"
        style={{
          width: percent(source.width, frame.width),
          left: percent(-frame.left, frame.width),
          top: percent(-frame.top, frame.height),
        }}
      />
      {overlay && <span aria-hidden="true" className="absolute inset-0" style={{ background: overlay }} />}
    </span>
  )
}
