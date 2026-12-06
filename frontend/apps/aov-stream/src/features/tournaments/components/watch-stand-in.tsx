import type { ReactNode } from "react"
import { useStreamLocale } from "../../../components/stream-locale"
import type { RoomShape } from "../../../lib/watch-types"
import { RoomPress } from "./watch-icon"
import "./watch-stand-in.css"

/**
 * In the place of what the room holds around its video: while that is on its way, or with `again` where it could not be
 * loaded. The video plays meanwhile.
 */
export function WatchStandIn({ shape: { shape, bar }, again }: { shape: RoomShape; again?: () => void }): ReactNode {
  const { text } = useStreamLocale()
  const state = again ? (
    <div className="tn-room-lost" role="alert">
      <p>{text("Chưa tải được phần theo dõi trận", "The match panel could not be loaded")}</p>
      <RoomPress onClick={again}>{text("Thử lại", "Retry")}</RoomPress>
    </div>
  ) : (
    <span
      className="tn-room-wait"
      role="status"
      aria-label={text("Đang tải phần theo dõi trận…", "Loading the match panel…")}
    />
  )
  // A video without a companion has the line over it alone, which waits in its place.
  if (shape === "bare") return <div className="tn-room-over tn-room-stand-in">{state}</div>
  const over = <div key="over" className="tn-room-over" />
  const companion = (
    <div key="companion" className="tn-room-side tn-room-stand-in">
      {state}
    </div>
  )
  if (again || !bar) return [over, companion]
  const line = <div key="bar" className="tn-room-bar" style={{ height: bar }} />
  return shape === "stack" ? [over, line, companion] : [over, companion, line]
}
