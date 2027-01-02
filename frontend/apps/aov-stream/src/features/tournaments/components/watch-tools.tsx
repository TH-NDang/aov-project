import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { watch } from "../../../components/watch-session"
import type { WatchMatch } from "../../../lib/watch-types"
import { lengthRows } from "../../../lib/watch-words"
import { RoomShare } from "./room-share"
import { RoomEnds, RoomIcon } from "./watch-icon"
import { WatchOptions } from "./watch-options"
import { WatchShortcuts } from "./watch-shortcuts"
import "./watch-tools.css"

/** The button of the room that opens its options, which the panel over the companion gives the focus back to. */
export type Opener = RefObject<HTMLButtonElement | null>

/** Opens over the companion; Escape and a press elsewhere close it, and the focus goes back to what opened it. */
function Panel({ opener, children }: { opener: Opener; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  // Before what stands in the panel takes the focus.
  useLayoutEffect(() => {
    const own = opener.current
    const before = own?.offsetParent ? own : (document.activeElement as HTMLElement | null)
    return () => before?.focus({ preventScroll: true })
  }, [opener])
  useEffect(() => {
    panel.current?.scrollIntoView({ block: "nearest" })
    const outside = (event: PointerEvent) => {
      const at = event.target as Node
      if (!panel.current?.contains(at) && !opener.current?.contains(at)) watch.show(null)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      event.preventDefault()
      watch.show(null)
    }
    document.addEventListener("pointerdown", outside)
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("pointerdown", outside)
      document.removeEventListener("keydown", escape)
    }
  }, [opener])
  return (
    <div ref={panel} className="tn-room-panel">
      {children}
    </div>
  )
}

/**
 * At the end of the line next to the video, where nobody has to scroll for it: how the match is watched, and the share
 * button. Once the video leaves something out at the viewer's wish, the first button says so by its name.
 */
export function WatchTools({
  match,
  words,
  opener,
}: {
  match: WatchMatch
  /** What there is room to name: both, the share button alone, or neither. */
  words: "ALL" | "SHARE" | null
  opener: Opener
}) {
  const { text } = useStreamLocale()
  const open = useWatch((view) => view.panel === "OPTIONS")
  const length = useWatch((view) => view.length)
  const short = length === "quick" || length === "games"
  const name = short && lengthRows(match, text).find((row) => row.length === length)?.name
  return (
    <RoomEnds>
      <RoomIcon
        ref={opener}
        icon="sliders"
        label={name || text("Cách xem", "Viewing options")}
        words={words === "ALL"}
        data-on={short || undefined}
        aria-expanded={open}
        onClick={() => watch.show("OPTIONS")}
      />
      <RoomShare match={match} words={!!words} />
    </RoomEnds>
  )
}

/** What opens over the companion, hung from a line of no height: how the match is watched, or the keys. */
export function WatchPanels({ match, opener }: { match: WatchMatch; opener: Opener }) {
  const panel = useWatch((view) => view.panel)
  if (!panel) return null
  return (
    <div className="tn-room-panels">
      <Panel key={panel} opener={opener}>
        {panel === "OPTIONS" ? <WatchOptions match={match} /> : <WatchShortcuts match={match} />}
      </Panel>
    </div>
  )
}
