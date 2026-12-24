import { useEffect, useRef, type ReactNode, type Ref } from "react"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import { useMediaQuery } from "../../../lib/use-media-query"
import { MapPanel } from "./map-panel"
import "./map-help.css"

export const HELP_ID = "wiki-map-help"

type Words = readonly [string, string]
/** One gesture: its drawing, the key held down for it, its name and what the map does. */
type Hand = { mark: keyof typeof MARKS; held?: string; does: Words; gives: Words }

/**
 * What a mouse does here that a reader would not guess (relief/camera-gestures.ts). A press on a picture, a drag of the
 * map or Escape needs no words.
 */
const BY_MOUSE: Hand[] = [
  { mark: "dragRight", does: ["Kéo chuột phải", "Right-drag"], gives: ["Xoay bản đồ", "Turn the map"] },
  { mark: "wheel", held: "Ctrl", does: ["cuộn", "scroll"], gives: ["Phóng to, thu nhỏ", "Zoom in or out"] },
  { mark: "double", does: ["Bấm đúp", "Double-click"], gives: ["Phóng to", "Zoom in"] },
  { mark: "double", held: "Ctrl", does: ["bấm đúp", "double-click"], gives: ["Thu nhỏ", "Zoom out"] },
  { mark: "drag", does: ["Kéo tiêu đề thẻ", "Drag a card's title"], gives: ["Di chuyển thẻ", "Move the card"] },
]

/** The same for fingers; everyone knows a pinch. */
const BY_TOUCH: Hand[] = [
  { mark: "twist", does: ["Xoay hai ngón", "Twist two fingers"], gives: ["Xoay bản đồ", "Turn the map"] },
  { mark: "tilt", does: ["Vuốt dọc hai ngón", "Slide two fingers"], gives: ["Nghiêng bản đồ", "Tilt the map"] },
  { mark: "tapTwice", does: ["Chạm đúp", "Double-tap"], gives: ["Phóng to", "Zoom in"] },
  { mark: "tapByTwo", does: ["Chạm hai ngón", "Two-finger tap"], gives: ["Thu nhỏ", "Zoom out"] },
  {
    mark: "tapSlide",
    does: ["Chạm đúp, giữ và kéo", "Double-tap and slide"],
    gives: ["Phóng to, thu nhỏ", "Zoom in or out"],
  },
]

/** The way to the list, among the tools of the board; the "?" key opens and closes it as well. */
export function HelpButton({
  ref,
  open,
  onOpen,
}: {
  ref: Ref<HTMLButtonElement>
  open: boolean
  onOpen: (open: boolean) => void
}) {
  const text = useWikiText()
  const toggle = useRef(() => onOpen(!open))
  useEffect(() => {
    toggle.current = () => onOpen(!open)
  })
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const typing = event.target instanceof Element && event.target.closest("input, textarea, [contenteditable]")
      if (event.key === "?" && !typing && !event.defaultPrevented) toggle.current()
    }
    document.addEventListener("keydown", press)
    return () => document.removeEventListener("keydown", press)
  }, [])
  return (
    <WikiTip title={text("Thao tác nhanh", "Shortcuts")}>
      <button
        ref={ref}
        type="button"
        className="wiki-map-help-open"
        aria-label={text("Thao tác nhanh", "Shortcuts")}
        aria-keyshortcuts="?"
        aria-expanded={open}
        aria-controls={open ? HELP_ID : undefined}
        onClick={() => onOpen(!open)}
      >
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M8.4 8.6a3.7 3.7 0 1 1 5.6 3.2c-1.3.8-2 1.5-2 3M12 18.9v.1" />
        </svg>
      </button>
    </WikiTip>
  )
}

/** The gestures of this page that are worth telling, for the hands the reader has: a mouse and keys, or fingers. */
export function MapHelp({ onClose }: { onClose?: () => void }) {
  const text = useWikiText()
  const touch = useMediaQuery("(pointer: coarse)")
  return (
    <MapPanel id={HELP_ID} title={text("Thao tác nhanh", "Shortcuts")} onClose={onClose}>
      <dl className="wiki-map-help">
        {(touch ? BY_TOUCH : BY_MOUSE).map(({ mark, held, does, gives }) => (
          <div key={mark + (held ?? "")}>
            <dt>
              <HandMark mark={mark} />
              <span>
                {held && (
                  <>
                    <kbd>{held}</kbd>
                    {" + "}
                  </>
                )}
                {text(...does)}
              </span>
            </dt>
            <dd>{text(...gives)}</dd>
          </div>
        ))}
      </dl>
    </MapPanel>
  )
}

const MOUSE = (
  <>
    <rect x="8" y="5" width="12" height="18" rx="6" />
    <path d="M8 12.5h12M14 5v7.5" />
  </>
)
const LEFT = <path className="wiki-map-help-lit" d="M14 5v7.5H8V11a6 6 0 0 1 6-6Z" />
const ASIDE = <path d="M4.5 11.5 2 14l2.5 2.5M23.5 11.5 26 14l-2.5 2.5" />
const finger = (x: number, y: number) => <circle className="wiki-map-help-lit" cx={x} cy={y} r="3.4" />
const ring = (x: number, y: number, r: number) => <circle cx={x} cy={y} r={r} />

/** The hands as small drawings: a mouse with the part in use filled, or the finger tips and where they go. */
const MARKS = {
  drag: (
    <>
      {MOUSE}
      {LEFT}
      {ASIDE}
    </>
  ),
  dragRight: (
    <>
      {MOUSE}
      <path className="wiki-map-help-lit" d="M14 5v7.5h6V11a6 6 0 0 0-6-6Z" />
      {ASIDE}
    </>
  ),
  wheel: (
    <>
      <rect x="8" y="5" width="12" height="18" rx="6" />
      <rect className="wiki-map-help-lit" x="12.6" y="8" width="2.8" height="6" rx="1.4" />
      <path d="m23 11 1.75-2 1.75 2M23 17l1.75 2 1.75-2" />
    </>
  ),
  double: (
    <>
      {MOUSE}
      {LEFT}
      <path d="M5.4 9.6A9 9 0 0 1 9 3.6M2.4 8.6A12 12 0 0 1 7 1.4" />
    </>
  ),
  twist: (
    <>
      {finger(8, 14)}
      {finger(20, 14)}
      <path d="M9 6.5a10 10 0 0 1 10 0M19.5 3.5v3.5H16M19 21.5a10 10 0 0 1-10 0M8.5 24.5V21H12" />
    </>
  ),
  tilt: (
    <>
      {finger(9, 14)}
      {finger(17, 14)}
      <path d="m10 7 3-3 3 3M10 21l3 3 3-3" />
    </>
  ),
  tapTwice: (
    <>
      {finger(14, 14)}
      {ring(14, 14, 7)}
      {ring(14, 14, 11)}
    </>
  ),
  tapSlide: (
    <>
      {finger(14, 10)}
      {ring(14, 10, 7)}
      <path d="M14 20.5V26m-3-3 3 3 3-3" />
    </>
  ),
  tapByTwo: (
    <>
      {finger(8, 14)}
      {finger(20, 14)}
      {ring(8, 14, 6)}
      {ring(20, 14, 6)}
    </>
  ),
} satisfies Record<string, ReactNode>

function HandMark({ mark }: { mark: keyof typeof MARKS }) {
  return (
    <svg
      viewBox="0 0 28 28"
      width="28"
      height="28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {MARKS[mark]}
    </svg>
  )
}
