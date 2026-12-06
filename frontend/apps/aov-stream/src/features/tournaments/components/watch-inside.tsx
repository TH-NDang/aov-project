import type { ReactNode } from "react"
import { LiveChat } from "../../../components/live-chat"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { scoreAfter } from "../../../lib/watch-place"
import type { WatchView } from "../../../lib/watch-store"
import type { Chapter, Place, RoomBar, RoomShape, WatchMatch } from "../../../lib/watch-types"
import { StoryBar } from "./story-bar"
import { StoryGames } from "./story-games"
import { StoryTabs } from "./story-tabs"
import { STAFF_HEAD, WatchStaff } from "./watch-staff"
import { WatchAfter } from "./watch-after"
import type { RoomFacts } from "./watch-facts"
import { WatchLine } from "./watch-line"
import { useEdges } from "./use-edges"
import { WatchBreak } from "./watch-next"
import { ResultBoard } from "./watch-result"
import { spanGames, WatchNow } from "./watch-now"
import { WatchScore } from "./watch-score"
import { WatchTools } from "./watch-tools"
import { WatchTop } from "./watch-top"
import { WatchUsed } from "./watch-used"
import "./watch-inside.css"

/** Where the video is, or that nobody knows. */
const stateOf = ({ failure, place }: WatchView): Place["state"] => (failure || !place ? "UNKNOWN" : place.state)

/** What is not known of the games the video is in; null where they are timed. */
function useFact(state: Place["state"], chapter: Chapter | null, several: boolean) {
  const { text } = useStreamLocale()
  const failed = useWatch((view) => view.failure != null)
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
 * What the companion shows of the game the video is in, or of the one that comes: how it ended, whatever the video has
 * told of it, as the bar under the video shows every mark at once. Under it, what the moment asks for: the heroes
 * each team may no longer pick while it is drafted, the way on to the next game in a break, the whole match after
 * the last.
 */
function Body({ match, facts, shape }: { match: WatchMatch; facts: RoomFacts; shape: RoomShape }) {
  const state = useWatch(stateOf)
  const at = useWatch((view) => view.place?.chapter ?? view.place?.next ?? null)
  const chosen = useWatch((view) => view.chosen)
  const edges = useEdges<HTMLDivElement>()
  const { story } = match
  const chapter = state === "UNKNOWN" ? (story.chapters[chosen] ?? null) : at
  const several = state === "SPAN" && !!chapter && spanGames(story, chapter).length > 1
  const fact = useFact(state, chapter, several)
  const names = shape.density !== "tight"
  return (
    <div ref={edges} className="tn-room-body">
      {chapter && !several && <ResultBoard match={match} chapter={chapter} names={names} />}
      {chapter && state === "DRAFT" && names && <WatchUsed match={match} chapter={chapter} />}
      {chapter && state === "BREAK" && <WatchBreak chapter={chapter} />}
      {state === "AFTER" && <WatchAfter match={match} facts={facts} />}
      {fact && <p className="tn-room-fact">{fact}</p>}
    </div>
  )
}

/** Beside or under the video: what match it is, how it ended, what is on, and how the game on it ended. */
function Companion({ match, facts, shape }: { match: WatchMatch; facts: RoomFacts; shape: RoomShape }) {
  const turned = shape.shape === "turned"
  const stacked = shape.shape === "stack"
  // A short window has no line of its own for the way up and out: what is needed of it ends another line.
  const top = !shape.phone && (stacked || (!turned && (shape.density === "roomy" || shape.density === "short")))
  const score = facts.score ?? scoreAfter(match, match.story.chapters.length)
  return (
    <>
      {top && <WatchTop facts={facts} />}
      {!shape.phone && <WatchScore match={match} score={score} />}
      <WatchNow match={match} score={score} phone={shape.phone} />
      <Body match={match} facts={facts} shape={shape} />
      <WatchTools match={match} stacked={stacked} bare={turned || shape.density === "tight"} />
    </>
  )
}

/**
 * What the room holds beside its video: what is happening, and the story of the match. It comes with a file of its own,
 * which the video does not wait for.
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
  if (kind === "NONE") return <WatchLine match={match} facts={facts} />
  const beside = shape.shape === "side" || shape.shape === "turned"
  if (kind === "CHAT") {
    const chat = (
      <aside key="chat" className="tn-room-side">
        {video && <LiveChat key={video} video={video} />}
      </aside>
    )
    const line = (
      <div key="bar" className="tn-room-bar">
        <WatchLine match={match} facts={facts} />
      </div>
    )
    return beside ? [chat, line] : [line, chat]
  }
  const barWidth = beside ? shape.video.width + shape.companion : width
  const companion = (
    <aside key="companion" className="tn-room-side" aria-label={text("Theo dõi trận", "Following the match")}>
      <Companion match={match} facts={facts} shape={shape} />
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
  return beside ? [companion, bar] : [bar, companion]
}
