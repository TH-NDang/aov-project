import { useRef, useState, type ReactNode } from "react"
import { LiveChat } from "../../../components/live-chat"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { draftNow, spanGames } from "../../../lib/watch-place"
import type { WatchAddress } from "../../../lib/watch-routes"
import type { WatchView } from "../../../lib/watch-store"
import type { Chapter, Place, RoomBar, RoomShape, WatchMatch } from "../../../lib/watch-types"
import { RoomShare } from "./room-share"
import { StoryBar } from "./story-bar"
import { StoryGames } from "./story-games"
import { StoryTabs } from "./story-tabs"
import { STAFF_HEAD, WatchStaff } from "./watch-staff"
import { WatchAfter } from "./watch-after"
import type { RoomFacts } from "./watch-facts"
import { WatchFights } from "./watch-fights"
import { RoomEnds } from "./watch-icon"
import { useEdges } from "./use-edges"
import { WatchBreak } from "./watch-next"
import { ResultBoard } from "./watch-result"
import { WatchNow } from "./watch-now"
import { WatchPanels, WatchTools, type Opener } from "./watch-tools"
import { WatchTop } from "./watch-top"
import { WatchUsed } from "./watch-used"
import { WatchViews, type RoomView } from "./watch-views"
import "./watch-inside.css"

/** What the line over a video names of its tools, by the width of the video. */
const wordsOver = (width: number) => (width >= 1500 ? "ALL" : width >= 1300 ? "SHARE" : null)

/** Where the video is, or that nobody knows. */
const stateOf = ({ failure, place }: WatchView): Place["state"] => (failure || !place ? "UNKNOWN" : place.state)

/** What is not known of the games the video is in; null where they are timed, or one is being drafted. */
function useFact(state: Place["state"], chapter: Chapter | null, several: boolean) {
  const { text } = useStreamLocale()
  const failed = useWatch((view) => view.failure != null)
  if (chapter?.game.drafting) return null
  if (state === "GAME")
    return text("Video này chỉ có mốc bắt đầu của từng ván.", "This video only has the start of each game.")
  if (state === "UNKNOWN")
    return failed ? null : text("Video này chưa có mốc của từng ván.", "The games of this video are not timed yet.")
  if (state !== "SPAN" || !chapter) return null
  return several
    ? text("Các ván này nằm trong đoạn này, chưa có mốc.", "These games are somewhere in here; they are not timed yet.")
    : text(
        `Ván ${chapter.number} nằm trong đoạn này, chưa có mốc.`,
        `Game ${chapter.number} is somewhere in here; it is not timed yet.`,
      )
}

/**
 * The game the companion tells of: the one the video is in, or the one that comes; past every game with a time, a game
 * being drafted while the match is played. `several` where nobody knows which of more games the video is in.
 */
function useTold({ story }: WatchMatch) {
  const state = useWatch(stateOf)
  const at = useWatch((view) => view.place?.chapter ?? view.place?.next ?? null)
  const drafted = useWatch((view) => (view.failure ? null : draftNow(story, view.place)))
  const chosen = useWatch((view) => view.chosen)
  const chapter = drafted ?? (state === "UNKNOWN" ? (story.chapters[chosen] ?? null) : at)
  const several = !drafted && state === "SPAN" && !!chapter && spanGames(story, chapter).length > 1
  return { state, chapter, several, drafted: !!drafted }
}

/**
 * What the companion shows of the game it tells of: its draft and lineups and how it ended, whatever the video has told
 * of it, as the bar under the video shows every mark at once, and under them the heroes each team played in the games
 * before, which it may not pick again; or its teamfights. Then what the moment asks for: the way on to the next game in
 * a break, the whole match after the last. `seat` is the player a link named, whose card stands open until it is closed.
 */
function Body({
  match,
  facts,
  shape,
  told: { state, chapter, several, drafted },
  view,
  seat,
  onSeen,
}: {
  match: WatchMatch
  facts: RoomFacts
  shape: RoomShape
  told: ReturnType<typeof useTold>
  view: RoomView
  seat: WatchAddress | null
  onSeen: () => void
}) {
  const edges = useEdges<HTMLDivElement>()
  const fact = useFact(state, chapter, several)
  const shown = several ? null : chapter
  return (
    <div ref={edges} className="tn-room-body">
      {shown && view === "FIGHTS" && <WatchFights match={match} chapter={shown} />}
      {shown && view === "LINEUP" && (
        <ResultBoard
          match={match}
          chapter={shown}
          open={seat?.game === shown.number ? seat.player : undefined}
          onSeen={onSeen}
        />
      )}
      {shown && view === "LINEUP" && shape.density !== "tight" && <WatchUsed match={match} chapter={shown} />}
      {chapter && state === "BREAK" && !drafted && <WatchBreak chapter={chapter} />}
      {state === "AFTER" && <WatchAfter match={match} facts={facts} />}
      {fact && <p className="tn-room-fact">{fact}</p>}
    </div>
  )
}

/**
 * Beside or under the video: what is on, and the draft, the lineups and the end of the game on it, or its teamfights
 * where the match has any. Where the story of the match runs under the video the games head it as tabs, but on a phone,
 * whose bar has them already. Under the video its first line ends with the tools of the room, which a line over the
 * video has where the companion stands beside it. A link to a teamfight opens on them, one to a player's build on its card.
 */
function Companion({
  match,
  facts,
  shape,
  kind,
  named,
  opener,
}: {
  match: WatchMatch
  facts: RoomFacts
  shape: RoomShape
  kind: RoomBar
  named: WatchAddress | null
  opener: Opener
}) {
  const stacked = shape.shape === "stack"
  const told = useTold(match)
  const [chosen, setChosen] = useState<RoomView>(named?.fight == null ? "LINEUP" : "FIGHTS")
  const [seat, setSeat] = useState(named?.player ? named : null)
  const offered = !!told.chapter && !told.several && match.story.chapters.some(({ fights }) => fights.length)
  const view = offered ? chosen : "LINEUP"
  const panels = <WatchPanels match={match} opener={opener} />
  return (
    <>
      {!stacked && panels}
      <WatchNow
        match={match}
        tabs={kind === "STORY" && !shape.phone}
        views={offered && <WatchViews view={view} fights={told.chapter!.fights.length} onView={setChosen} />}
        tools={stacked && <WatchTools match={match} words={shape.phone ? null : "ALL"} opener={opener} />}
      />
      {stacked && panels}
      <Body
        match={match}
        facts={facts}
        shape={shape}
        told={told}
        view={view}
        seat={seat}
        onSeen={() => setSeat(null)}
      />
    </>
  )
}

/**
 * What the room holds around its video: the line over it that says what match it is, what is happening beside it and
 * the story of the match under it. It comes with a file of its own, which the video does not wait for. The line over the
 * video, or over the companion of a turned phone, ends with the tools of the room where the companion is beside it, and with the share button alone where the
 * room has nothing to follow the match by.
 */
export function WatchInside({
  match,
  facts,
  kind,
  shape,
  width,
  named,
}: {
  match: WatchMatch
  facts: RoomFacts
  kind: RoomBar
  shape: RoomShape
  /** The window's. */
  width: number
  /** What the link that led here named. */
  named: WatchAddress | null
}): ReactNode {
  const { text } = useStreamLocale()
  const video = useWatch((view) => view.video)
  const opener = useRef<HTMLButtonElement>(null)
  const lone = kind === "NONE" || kind === "CHAT"
  const over = (
    <div key="over" className="tn-room-over">
      <WatchTop
        match={match}
        facts={facts}
        ends={
          lone ? (
            <RoomEnds>
              <RoomShare match={match} />
            </RoomEnds>
          ) : (
            shape.shape !== "stack" && <WatchTools match={match} words={wordsOver(shape.video.width)} opener={opener} />
          )
        }
      />
    </div>
  )
  if (kind === "NONE") return over
  if (kind === "CHAT")
    return [
      over,
      <aside key="chat" className="tn-room-side">
        {video && <LiveChat key={video} video={video} />}
      </aside>,
    ]
  const beside = shape.shape === "side" || shape.shape === "turned"
  const barWidth = beside ? shape.video.width + shape.companion : width
  const companion = (
    <aside key="companion" className="tn-room-side" aria-label={text("Theo dõi trận", "Following the match")}>
      <Companion match={match} facts={facts} shape={shape} kind={kind} named={named} opener={opener} />
    </aside>
  )
  const bar = (
    <div key="bar" className="tn-room-bar">
      {kind === "TABS" ? (
        <StoryTabs match={match} phone={shape.phone || shape.shape === "turned"} />
      ) : shape.phone ? (
        <StoryGames match={match} width={barWidth} />
      ) : shape.shape === "turned" ? (
        <StoryBar match={match} width={barWidth} size="turned" />
      ) : (
        <>
          <StoryBar match={match} width={barWidth} size="strip" indent={STAFF_HEAD} />
          <WatchStaff match={match} width={barWidth} size="wide" />
        </>
      )}
    </div>
  )
  return beside ? [over, companion, bar] : [over, bar, companion]
}
