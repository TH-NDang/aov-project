import type { ReactNode } from "react"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { ZOOM_STEP } from "../../../lib/staff-view"
import "./staff-zoom.css"

/** Within this of a zoom of 1 the game shows whole. */
const WHOLE = 1.001

/**
 * The zoom of a staff as buttons: out and in side by side over the heads of a wide staff; on a phone, beside the tabs of
 * the games, one that turns between the whole game and as close as the game reads at ease. A game short enough to read
 * whole has none.
 */
export function StaffZoom({
  size,
  zoom,
  first,
  most,
  onZoom,
}: {
  size: "wide" | "phone"
  zoom: number
  first: number
  most: number
  onZoom(zoom: number): void
}): ReactNode {
  const { text } = useStreamLocale()
  if (most <= WHOLE) return null
  const whole = zoom <= WHOLE
  if (size === "phone") {
    const label = whole ? text("Phóng to", "Zoom in") : text("Xem cả ván", "See the whole game")
    return (
      <div className="tn-staff-zoom" data-size="phone">
        <Tip label={label}>
          <button
            type="button"
            aria-label={label}
            onClick={() => onZoom(whole ? (first > WHOLE ? first : ZOOM_STEP * ZOOM_STEP) : 1)}
          >
            <StreamIcon name={whole ? "zoomIn" : "zoomOut"} size={18} />
          </button>
        </Tip>
      </div>
    )
  }
  const closest = zoom >= most - 0.001
  const keys = text("Ctrl + cuộn chuột", "Ctrl + wheel")
  const out = text("Thu nhỏ", "Zoom out")
  const into = text("Phóng to", "Zoom in")
  return (
    <div className="tn-staff-zoom" role="group" aria-label={text("Thu phóng", "Zoom")}>
      <Tip label={`${out} · ${keys}`}>
        <button
          type="button"
          aria-label={out}
          aria-disabled={whole || undefined}
          onClick={() => !whole && onZoom(zoom / ZOOM_STEP)}
        >
          <StreamIcon name="zoomOut" size={16} />
        </button>
      </Tip>
      <Tip label={`${into} · ${keys}`}>
        <button
          type="button"
          aria-label={into}
          aria-disabled={closest || undefined}
          onClick={() => !closest && onZoom(zoom * ZOOM_STEP)}
        >
          <StreamIcon name="zoomIn" size={16} />
        </button>
      </Tip>
    </div>
  )
}
