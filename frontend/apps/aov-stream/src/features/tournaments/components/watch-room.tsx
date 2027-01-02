import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react"
import { OnDemandPart } from "../../../components/on-demand"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { useWholeScreen } from "../../../components/use-whole-screen"
import { showRoom } from "../../../components/video-place"
import { watch } from "../../../components/watch-session"
import { chatMissing, chatVideo, useChatRoom } from "../../../lib/use-live-chat"
import { turnedOver, wholeScreen } from "../../../lib/watch-shape"
import type { WatchAddress } from "../../../lib/watch-routes"
import type { RoomBar, RoomShape, WatchMatch } from "../../../lib/watch-types"
import { roomInside } from "./room-inside"
import { useRoomShape } from "./use-room-shape"
import type { RoomFacts } from "./watch-facts"
import { WatchScreen } from "./watch-screen"
import { WatchStandIn } from "./watch-stand-in"
import "./watch-room.css"

/**
 * What stands under the video: the chat of a broadcast that is on, the story of the match, its games as tabs where
 * nothing is timed, or neither.
 */
function barKind({ story, live }: WatchMatch, failed: boolean, chat: boolean): RoomBar {
  if (live && chat) return "CHAT"
  if (!story.chapters.length || (live && story.level !== "TIMED")) return "NONE"
  return failed || story.level === "PLAIN" ? "TABS" : "STORY"
}

/** The sizes the room takes, which its parts read. */
const sizesOf = (width: number, shape: RoomShape) =>
  ({
    "--room-w": `${width}px`,
    "--room-video-w": `${shape.video.width}px`,
    "--room-video-h": `${shape.video.height}px`,
    "--room-side-w": `${shape.companion}px`,
    "--room-top-h": `${shape.top}px`,
  }) as CSSProperties

/** A phone turned sideways while its video plays shows the room from its top. */
function useTurned(room: RefObject<HTMLElement | null>, width: number, height: number) {
  const before = useRef({ width, height })
  useEffect(() => {
    const was = before.current
    before.current = { width, height }
    const turned = turnedOver(was, { width, height }) && window.matchMedia("(hover: none)").matches
    if (turned && room.current && watch.view().player === "PLAYING") showRoom(room.current)
  }, [room, width, height])
}

/**
 * The room a match is watched in, in the place of its head: the video as large as the window allows, beside it what is
 * happening, and under both the story of the match. The video itself stands in the frame of the app, over its place.
 */
export function WatchRoom({
  match,
  facts,
  named = null,
}: {
  match: WatchMatch
  facts: RoomFacts
  /** What the link that led here named, which the room opens as it comes in. */
  named?: WatchAddress | null
}): ReactNode {
  const { text } = useStreamLocale()
  const failed = useWatch((view) => view.failure != null)
  // A stream that is on has the room's chat, unless the site keeps none for its video.
  const video = chatVideo(useWatch((view) => view.video))
  const chatRoom = useChatRoom(match.live ? video : null)
  const chat = match.live && !!video && !chatMissing(chatRoom)
  const kind = barKind(match, failed, chat)
  const { width, height, shape } = useRoomShape(kind)
  useWholeScreen(wholeScreen({ width, height }))
  const room = useRef<HTMLElement>(null)
  useTurned(room, width, height)
  // What was opened over the companion goes with the room, and does not wait for the reader to come back.
  useEffect(() => () => watch.show(null), [])
  // Parts that change places with the shape of the window would come in again.
  const [entering, setEntering] = useState(true)
  const { A, B } = match.teams

  return (
    <section
      ref={room}
      className="tn-room tn-night"
      data-video-room=""
      data-shape={shape.shape}
      data-density={shape.density}
      data-phone={shape.phone || undefined}
      data-chat={kind === "CHAT" || undefined}
      data-entering={entering || undefined}
      onAnimationEnd={() => setEntering(false)}
      tabIndex={-1}
      aria-label={text("Phòng xem", "Watch room")}
      style={sizesOf(width, shape)}
    >
      <h1 className="sr-only">{text(`${A.name} gặp ${B.name}`, `${A.name} vs ${B.name}`)}</h1>
      <button type="button" className="tn-room-stop" onClick={() => watch.focus()}>
        {text("Tới video", "To the video")}
      </button>
      <WatchScreen match={match} />
      <OnDemandPart
        part={roomInside}
        waiting={<WatchStandIn shape={shape} />}
        failed={(again) => <WatchStandIn shape={shape} again={again} />}
      >
        {(Inside) => <Inside match={match} facts={facts} kind={kind} shape={shape} width={width} named={named} />}
      </OnDemandPart>
    </section>
  )
}

/**
 * In the place of the room while its video is on its way: as large as the room will be, so that the page under it stands
 * still. Before the games of the match are known, the room of one that has been played.
 */
export function RoomStandIn({ match }: { match: WatchMatch | null }): ReactNode {
  const { text } = useStreamLocale()
  const kind = match ? barKind(match, false, match.live) : "STORY"
  const { width, height, shape } = useRoomShape(kind)
  useWholeScreen(wholeScreen({ width, height }))
  return (
    <section
      className="tn-room tn-night"
      data-shape={shape.shape}
      data-density={shape.density}
      data-phone={shape.phone || undefined}
      data-chat={kind === "CHAT" || undefined}
      aria-busy="true"
      aria-label={text("Phòng xem", "Watch room")}
      style={sizesOf(width, shape)}
    >
      <div className="tn-room-screen" />
      <WatchStandIn shape={shape} />
    </section>
  )
}
