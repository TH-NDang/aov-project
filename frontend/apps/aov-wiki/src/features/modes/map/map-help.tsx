import { useEffect, useRef, type ReactNode } from "react"
import { WikiTip } from "../../../components/wiki-tip"
import { useWikiText } from "../../../context/wiki-context"
import { useMediaQuery } from "../../../lib/use-media-query"
import { MapPanel } from "./map-panel"
import "./map-help.css"

export const HELP_ID = "wiki-map-help"

type Words = readonly [string, string]
/** One thing the hands can do: how, with the key held down for it, and what the map does. */
type Hand = { mark: keyof typeof MARKS; does: Words; gives: Words; held?: string } | { key: string; gives: Words }

/** What a mouse and the keys do on the page (relief/camera-gestures.ts), the most used first. */
const BY_MOUSE: { name: Words; hands: Hand[] }[] = [
  {
    name: ["Bản đồ", "Map"],
    hands: [
      { mark: "drag", does: ["Kéo", "Drag"], gives: ["Xoay, phóng to rồi thì dời", "Turns, or moves once closer"] },
      { mark: "dragRight", does: ["Kéo chuột phải", "Right-drag"], gives: ["Xoay ở mọi cỡ", "Turns at any size"] },
      { mark: "wheel", held: "Ctrl", does: ["cuộn", "scroll"], gives: ["Phóng to, thu nhỏ", "Zooms"] },
      { mark: "double", does: ["Bấm đúp", "Double click"], gives: ["Phóng to chỗ đó", "Zooms in there"] },
      { mark: "double", held: "Ctrl", does: ["bấm đúp", "double click"], gives: ["Thu nhỏ", "Zooms out"] },
    ],
  },
  {
    name: ["Nội dung", "Details"],
    hands: [
      {
        mark: "press",
        does: ["Bấm vào hình", "Click a picture"],
        gives: ["Mở thẻ, bấm lại để đóng", "Opens its card"],
      },
      { mark: "drag", does: ["Kéo tên thẻ", "Drag its title"], gives: ["Dời thẻ sang chỗ khác", "Moves the card"] },
      { mark: "drag", does: ["Kéo thanh giờ", "Drag the time line"], gives: ["Xem phút khác", "Shows another minute"] },
      { mark: "rest", does: ["Rê vào hình lính", "Rest on minions"], gives: ["Mở tình huống lính", "Opens the waves"] },
    ],
  },
  {
    name: ["Khi mở Tầm nhìn", "With Vision open"],
    hands: [
      { mark: "press", does: ["Bấm bản đồ", "Click the map"], gives: ["Cắm mắt", "Plants an eye"] },
      { mark: "drag", does: ["Kéo ghim", "Drag a pin"], gives: ["Dời mắt", "Moves the eye"] },
    ],
  },
  {
    name: ["Phím", "Keys"],
    hands: [
      { key: "Esc", gives: ["Đóng thẻ đang mở", "Closes what is open"] },
      { key: "Delete", gives: ["Bỏ mắt đang chọn", "Takes the chosen eye off"] },
      { key: "?", gives: ["Mở, đóng bảng này", "Opens or closes this list"] },
    ],
  },
]

/** What fingers do. */
const BY_TOUCH: typeof BY_MOUSE = [
  {
    name: ["Bản đồ", "Map"],
    hands: [
      {
        mark: "finger",
        does: ["Kéo một ngón", "One finger"],
        gives: ["Xoay, phóng to rồi thì dời", "Turns, or moves once closer"],
      },
      { mark: "pinch", does: ["Chụm hai ngón", "Pinch"], gives: ["Phóng to, thu nhỏ", "Zooms"] },
      { mark: "twist", does: ["Vặn hai ngón", "Twist"], gives: ["Xoay", "Turns"] },
      { mark: "tilt", does: ["Hai ngón lên xuống", "Two fingers up, down"], gives: ["Nghiêng", "Tilts"] },
      { mark: "tapTwice", does: ["Chạm đúp", "Double tap"], gives: ["Phóng to chỗ đó", "Zooms in there"] },
      { mark: "tapByTwo", does: ["Chạm hai ngón", "Two-finger tap"], gives: ["Thu nhỏ", "Zooms out"] },
      {
        mark: "tapSlide",
        does: ["Chạm đúp rồi kéo", "Double tap, slide"],
        gives: ["Phóng bằng một tay", "Zooms with one hand"],
      },
    ],
  },
  {
    name: ["Nội dung", "Details"],
    hands: [
      { mark: "tap", does: ["Chạm vào hình", "Tap a picture"], gives: ["Mở thẻ của hình đó", "Opens its card"] },
      { mark: "tilt1", does: ["Kéo tên thẻ", "Drag its title"], gives: ["Thẻ cao lên, thấp xuống", "Sizes the card"] },
      {
        mark: "finger",
        does: ["Kéo thanh giờ", "Drag the time line"],
        gives: ["Xem phút khác", "Shows another minute"],
      },
    ],
  },
  {
    name: ["Khi mở Tầm nhìn", "With Vision open"],
    hands: [
      { mark: "tap", does: ["Chạm bản đồ", "Tap the map"], gives: ["Cắm mắt", "Plants an eye"] },
      { mark: "finger", does: ["Kéo ghim", "Drag a pin"], gives: ["Dời mắt", "Moves the eye"] },
    ],
  },
]

/** The way to the list, among the tools of the board; the "?" key opens and closes it as well. */
export function HelpButton({ open, onOpen }: { open: boolean; onOpen: (open: boolean) => void }) {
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
        type="button"
        className="wiki-map-help-open"
        aria-label={text("Thao tác nhanh", "Shortcuts")}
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

/** What the hands can do on this page, for the hands the reader has: a mouse and keys, or fingers. */
export function MapHelp({ onClose }: { onClose?: () => void }) {
  const text = useWikiText()
  const touch = useMediaQuery("(pointer: coarse)")
  return (
    <MapPanel id={HELP_ID} title={text("Thao tác nhanh", "Shortcuts")} onClose={onClose}>
      <div className="wiki-map-help">
        {(touch ? BY_TOUCH : BY_MOUSE).map(({ name, hands }) => (
          <section key={name[1]}>
            <h3>{text(...name)}</h3>
            <dl>
              {hands.map((hand) => (
                <div key={"key" in hand ? hand.key : hand.does[1] + (hand.held ?? "")}>
                  <dt>
                    {"key" in hand ? (
                      <kbd>{hand.key}</kbd>
                    ) : (
                      <>
                        <HandMark mark={hand.mark} />
                        <span>
                          {hand.held && (
                            <>
                              <kbd>{hand.held}</kbd>{" "}
                            </>
                          )}
                          {text(...hand.does)}
                        </span>
                      </>
                    )}
                  </dt>
                  <dd>{text(...hand.gives)}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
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
  press: (
    <>
      {MOUSE}
      {LEFT}
    </>
  ),
  rest: <path d="M9 5.5v16l4.2-4 2.8 6 2.8-1.3-2.8-5.8 5.6-.5Z" />,
  finger: (
    <>
      {finger(14, 14)}
      <path d="M7 11 4 14l3 3M21 11l3 3-3 3" />
    </>
  ),
  tilt1: (
    <>
      {finger(14, 14)}
      <path d="m11 7 3-3 3 3M11 21l3 3 3-3" />
    </>
  ),
  pinch: (
    <>
      {finger(10, 18)}
      {finger(18, 10)}
      <path d="M4 19.5V24h4.5M19.5 4H24v4.5" />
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
  tap: (
    <>
      {finger(14, 14)}
      {ring(14, 14, 7.5)}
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
