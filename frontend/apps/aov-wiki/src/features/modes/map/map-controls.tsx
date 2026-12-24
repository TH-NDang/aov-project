import type { ReactNode } from "react"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import type { DragTool } from "./relief/camera-drag"
import type { ReliefCamera } from "./relief/use-relief-camera"
import "./map-controls.css"

/** How much closer one press of a zoom button comes. */
const STEP = 1.5

/**
 * The tools of the board: closer and further, whether a drag turns or moves the map, and back to the view it opened
 * with. The one that is lit follows the keys and the fingers that are down. On a phone they share a row with what else
 * the page puts there.
 */
export function MapControls({
  camera,
  turn,
  children,
}: {
  camera: ReliefCamera
  /** Which way the map is turned, in degrees, for the needle of the compass. */
  turn: number
  children?: ReactNode
}) {
  const text = useWikiText()
  const { fly, drag, pick, close } = camera
  const tools: { tool: DragTool; name: string; tip: string; d: string }[] = [
    {
      tool: "turn",
      name: text("Kéo để xoay", "Drag to turn"),
      tip: text("Kéo để xoay, hoặc giữ Ctrl", "Drag to turn, or hold Ctrl"),
      d: "M20 12a8 8 0 1 1-2.6-5.9M20 3.5v4.2h-4.2",
    },
    {
      tool: "move",
      name: text("Kéo để di chuyển", "Drag to move"),
      tip: text("Kéo để di chuyển", "Drag to move"),
      d: "M12 3v18M3 12h18M9.5 5.5 12 3l2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5",
    },
  ]
  return (
    <div className="wiki-map-tools">
      {children}
      <div className="wiki-map-controls" role="group" aria-label={text("Góc nhìn", "View")}>
        <div className="wiki-map-controls-part" data-zoom="">
          <WikiTip title={text("Phóng to", "Zoom in")}>
            <button
              type="button"
              aria-label={text("Phóng to", "Zoom in")}
              disabled={camera.nearest}
              onClick={() => fly((now) => ({ zoom: now.zoom * STEP }))}
            >
              <Mark d="M12 5v14M5 12h14" />
            </button>
          </WikiTip>
          <WikiTip title={text("Thu nhỏ", "Zoom out")}>
            <button
              type="button"
              aria-label={text("Thu nhỏ", "Zoom out")}
              disabled={camera.furthest}
              onClick={() => fly((now) => ({ zoom: now.zoom / STEP }))}
            >
              <Mark d="M5 12h14" />
            </button>
          </WikiTip>
        </div>
        <div className="wiki-map-controls-part">
          {tools.map(({ tool, name, tip, d }) => (
            <WikiTip key={tool} title={tip}>
              <button
                type="button"
                aria-label={name}
                aria-pressed={drag === tool}
                disabled={tool === "move" && !close}
                onClick={() => pick(tool)}
              >
                <Mark d={d} />
              </button>
            </WikiTip>
          ))}
          <WikiTip title={text("Về góc ban đầu", "Reset the view")}>
            <button
              type="button"
              aria-label={text("Về góc ban đầu", "Reset the view")}
              disabled={!camera.moved}
              onClick={camera.home}
            >
              <span className="wiki-map-compass" style={{ rotate: `${turn}deg` }}>
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  <path className="wiki-map-compass-near" d="M12 3.5 15.4 12H8.6Z" />
                  <path className="wiki-map-compass-far" d="M12 20.5 8.6 12h6.8Z" />
                </svg>
              </span>
            </button>
          </WikiTip>
        </div>
      </div>
    </div>
  )
}

function Mark({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  )
}
