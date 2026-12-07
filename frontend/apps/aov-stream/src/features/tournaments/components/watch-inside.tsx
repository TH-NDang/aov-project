import type { ReactNode } from "react"
import { LiveChat } from "../../../components/live-chat"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { draftNow, spanGames } from "../../../lib/watch-place"
import type { WatchView } from "../../../lib/watch-store"
import type { Chapter, Place, RoomBar, RoomShape, WatchMatch } from "../../../lib/watch-types"
import { StoryBar } from "./story-bar"
import { StoryGames } from "./story-games"
import { StoryTabs } from "./story-tabs"
import { STAFF_HEAD, WatchStaff } from "./watch-staff"
import { WatchAfter } from "./watch-after"
import type { RoomFacts } from "./watch-facts"
import { RoomEnds } from "./watch-icon"
import { useEdges } from "./use-edges"
import { WatchBreak } from "./watch-next"
import { ResultBoard } from "./watch-result"
import { WatchNow } from "./watch-now"
import { CopyLink, WatchTools } from "./watch-tools"
import { WatchTop } from "./watch-top"
import { WatchUsed } from "./watch-used"
import "./watch-inside.css"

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
 * What the companion shows of the game the video is in, or of the one that comes: its draft and lineups and how it
 * ended, whatever the video has told of it, as the bar under the video shows every mark at once. Past every game with
 * a time, a game being drafted while the match is played shows its draft as it is recorded. Under it, the heroes each
 * team played in the games before, which it may not pick again, then what the moment asks for: the way on to the next
 * game in a break, the whole match after the last.
 */
function Body({ match, facts, shape }: { match: WatchMatch; facts: RoomFacts; shape: RoomShape }) {
  const state = useWatch(stateOf)
  const at = useWatch((view) => view.place?.chapter ?? view.place?.next ?? null)
  const drafted = useWatch((view) => (view.failure ? null : draftNow(match.story, view.place)))
  const chosen = useWatch((view) => view.chosen)
  const edges = useEdges<HTMLDivElement>()
  const { story } = match
  const chapter = drafted ?? (state === "UNKNOWN" ? (story.chapters[chosen] ?? null) : at)
  const several = !drafted && state === "SPAN" && !!chapter && spanGames(story, chapter).length > 1
  const fact = useFact(state, chapter, several)
  return (
    <div ref={edges} className="tn-room-body">
      {chapter && !several && <ResultBoard match={match} chapter={chapter} />}
      {chapter && !several && shape.density !== "tight" && <WatchUsed match={match} chapter={chapter} />}
      {chapter && state === "BREAK" && !drafted && <WatchBreak chapter={chapter} />}
      {state === "AFTER" && <WatchAfter match={match} facts={facts} />}
      {fact && <p className="tn-room-fact">{fact}</p>}
    </div>
  )
}

/**
 * Beside or under the video: what is on, and the draft, the lineups and the end of the game on it. Where the story of
 * the match runs under the video the games head it as tabs, but on a phone, whose bar has them already.
 */
function Companion({
  match,
  facts,
  shape,
  kind,
}: {
  match: WatchMatch
  facts: RoomFacts
  shape: RoomShape
  kind: RoomBar
}) {
  const turned = shape.shape === "turned"
  const stacked = shape.shape === "stack"
  return (
    <>
      <WatchNow match={match} tabs={kind === "STORY" && !shape.phone} />
      <Body match={match} facts={facts} shape={shape} />
      <WatchTools match={match} stacked={stacked} bare={turned || shape.density === "tight"} />
    </>
  )
}

/**
 * What the room holds around its video: the line over it that says what match it is, what is happening beside it and
 * the story of the match under it. It comes with a file of its own, which the video does not wait for. Where the room
 * has nothing under the video, the line over it ends with the link to the moment.
 */
export function WatchInside({
  match,
  facts,
  kind,
  shape,
  width,
}: {
  match: WatchMatch
  facts: RoomFacts
  kind: RoomBar
  shape: RoomShape
  /** The window's. */
  width: number
}): ReactNode {
  const { text } = useStreamLocale()
  const video = useWatch((view) => view.video)
  const lone = kind === "NONE" || kind === "CHAT"
  const over = (
    <div key="over" className="tn-room-over">
      <WatchTop
        match={match}
        facts={facts}
        ends={
          lone && (
            <RoomEnds>
              <CopyLink match={match} />
            </RoomEnds>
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
      <Companion match={match} facts={facts} shape={shape} kind={kind} />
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
