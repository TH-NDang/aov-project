import type { ReactNode } from "react"
import { GoLink } from "../../../components/go-link"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { watch } from "../../../components/watch-session"
import { draftNow, pausedBy, scoreAt, spanGames } from "../../../lib/watch-place"
import type { Chapter, Place, WatchMatch } from "../../../lib/watch-types"
import { gameWords, pauseWords, shortName, videoClock, type Say } from "../../../lib/watch-words"
import { currentGame } from "./story-bar"
import { GameTabs } from "./story-games"
import { RoomIcon, RoomPress } from "./watch-icon"
import "./watch-now.css"

/** Who won a game or the match, where the video has told it. */
function resultWords(match: WatchMatch, place: Place & { state: "BREAK" | "AFTER" }, text: Say) {
  if (place.state === "AFTER" && match.finished) {
    const { A, B } = scoreAt(match, place)
    if (A === B) return text(`Hòa ${A}–${B}`, `Draw ${A}–${B}`)
    const winner = shortName(match, A > B ? "A" : "B")
    return text(`${winner} thắng trận`, `${winner} win the match`)
  }
  const { number, winner } = place.chapter
  if (!winner) return text(`Hết ván ${number}`, `End of game ${number}`)
  const name = shortName(match, winner)
  return text(`${name} thắng ván ${number}`, `${name} win game ${number}`)
}

/** What is on: a game, which leads to its page, or what stands between two of them; a game being drafted has no page yet. */
function NowName({
  match,
  place,
  chapter,
  drafted,
}: {
  match: WatchMatch
  place: Place | null
  chapter: Chapter | null
  drafted: Chapter | null
}) {
  const { text } = useStreamLocale()
  if (drafted) return gameWords(drafted.number, text)
  if (place?.state === "BEFORE") {
    const number = place.next?.number ?? 1
    return number > 1 ? text(`Trước ván ${number}`, `Before game ${number}`) : text("Trước trận", "Before the match")
  }
  if (place?.state === "BREAK" || place?.state === "AFTER") return resultWords(match, place, text)
  if (!chapter) return null
  const games = place?.state === "SPAN" ? spanGames(match.story, chapter) : [chapter]
  if (games.length > 1) {
    const numbers = `${games[0]!.number}–${games.at(-1)!.number}`
    return text(`Ván ${numbers}`, `Games ${numbers}`)
  }
  return <GoLink to={`/games/${chapter.game.id}`}>{gameWords(chapter.number, text)}</GoLink>
}

/**
 * What of it, in words. The clock of a game is left to the video; under the tabs of the games, so are the draft, which
 * the bar under the video names, and a game without times, which the companion says is one. A pause names the team that
 * called it, where the record does.
 */
function useNowWords(match: WatchMatch, place: Place | null, tabs: boolean, drafting: boolean) {
  const { text } = useStreamLocale()
  const count = useWatch((view) => view.count)
  // The bar under the video has no time for a game being drafted, so its draft is named here.
  if (drafting) return text("đang cấm chọn", "being drafted")
  if (tabs && (place?.state === "DRAFT" || place?.state === "GAME")) return null
  if (place?.state === "BEFORE") {
    if (!place.next) return null
    const left = videoClock(Math.ceil(place.left))
    return place.next.draftStart == null
      ? text(`vào trận sau\u00a0${left}`, `starts in\u00a0${left}`)
      : text(`cấm chọn sau\u00a0${left}`, `draft in\u00a0${left}`)
  }
  if (place?.state === "DRAFT") return text("cấm chọn", "draft")
  if (place?.state === "GAME") return place.over ? null : text("đang chiếu", "on now")
  if (place?.state !== "WAIT" && place?.state !== "PAUSE") return null
  if (count) return text(`bỏ qua sau ${count.seconds} giây`, `skipping in ${count.seconds} s`)
  if (place.state === "PAUSE") {
    const team = pausedBy(place.chapter, place.clock)
    return team ? pauseWords(match, team, text) : text("tạm dừng", "paused")
  }
  // Short of room the time wraps with the words before it.
  return text(`vào trận sau\u00a0${videoClock(place.left)}`, `starts in\u00a0${videoClock(place.left)}`)
}

/** What the browser asks for before the video may play with its sound. */
const askedWords = (text: Say) =>
  window.matchMedia("(hover: none)").matches
    ? text("Chạm vào video để phát", "Tap the video to play")
    : text("Bấm vào video để phát", "Click the video to play")

/** From mark to mark, or from piece to piece of the short cut. */
function Steps({ quick }: { quick: boolean }) {
  const { text } = useStreamLocale()
  return (
    <span className="tn-room-steps">
      <RoomIcon
        icon="skipBack"
        data-solid=""
        label={quick ? text("Đoạn trước", "Previous piece") : text("Mốc trước", "Previous mark")}
        shortcut="["
        onClick={() => watch.step(-1)}
      />
      <RoomIcon
        icon="skip"
        data-solid=""
        label={quick ? text("Đoạn sau", "Next piece") : text("Mốc sau", "Next mark")}
        shortcut="]"
        onClick={() => watch.step(1)}
      />
    </span>
  )
}

/** The way ahead from where the video is; `note` says under its words what is on. */
function useAhead(place: Place | null, note: string | null): ReactNode {
  const { text } = useStreamLocale()
  const quick = useWatch((view) => view.length === "quick")
  const counting = useWatch((view) => view.count != null)
  const skip = (words: string) => (
    <RoomPress kind="skip" note={note} onClick={() => watch.skip()}>
      {words}
    </RoomPress>
  )
  if (place?.state === "BEFORE")
    return place.next && skip(text(`Tới ván ${place.next.number}`, `To game ${place.next.number}`))
  if (place?.state === "PLAY") return <Steps quick={quick} />
  if (place?.state === "DRAFT" && quick) return <Steps quick />
  if (counting && (place?.state === "WAIT" || place?.state === "PAUSE"))
    return (
      <RoomPress kind="stay" note={note} onClick={() => watch.stay()}>
        {text("Ở lại", "Stay")}
      </RoomPress>
    )
  if (place?.state === "DRAFT" || place?.state === "WAIT") return skip(text("Vào trận", "To the game"))
  if (place?.state === "PAUSE") return skip(text(`Bỏ qua ${videoClock(place.left)}`, `Skip ${videoClock(place.left)}`))
  if (place?.state === "GAME" || place?.state === "SPAN") {
    const next = place.state === "SPAN" || place.over ? place.next : null
    return next && skip(text(`Tới ván ${next.number}`, `To game ${next.number}`))
  }
  return null
}

/**
 * Which game the video is in, what of it is on, and the way ahead. Beside or under a video told as a story the games
 * stand as tabs, which say who won each and play it. `views` chooses what the companion shows of the game: under the
 * tabs it leads the line of the way ahead, whose words then stand in its button; elsewhere it has a line of its own.
 */
export function WatchNow({
  match,
  tabs,
  views,
  tools,
}: {
  match: WatchMatch
  tabs: boolean
  views: ReactNode
  /** What closes the line of the way ahead, where the companion stands under the video. */
  tools?: ReactNode
}) {
  const { text } = useStreamLocale()
  const now = useWatch((view) => (view.failure ? null : view.place))
  const drafted = useWatch((view) => (view.failure ? null : draftNow(match.story, view.place)))
  const chosen = useWatch((view) => view.chosen)
  const tap = useWatch((view) => view.tapNeeded)
  const place = now?.state === "UNKNOWN" ? null : now
  const chapter = place ? place.chapter : (match.story.chapters[chosen] ?? null)
  const words = useNowWords(match, place, tabs, !!drafted)
  const asked = tap ? askedWords(text) : null
  const ahead = useAhead(place, tabs && views ? words : null)
  const marked = useWatch(currentGame)
  const said = asked ? (
    <p data-asked="">{asked}</p>
  ) : (
    words && <p data-spare={place?.state === "DRAFT" || undefined}>{words}</p>
  )
  if (tabs)
    return (
      <div className="tn-room-now" data-tabs="">
        {/* The tabs say which game the companion tells of; a reader hears it as its heading. */}
        <h2 className="sr-only">{gameWords(match.story.chapters[marked]?.number ?? 1, text)}</h2>
        <div className="tn-room-tabs">
          <GameTabs match={match} />
        </div>
        {(views || said || ahead || tools) && (
          <div className="tn-room-way" data-views={!!views || undefined} data-noted={(!!views && !!words) || undefined}>
            {views}
            {/* Beside the choice of what to see, the words are in the button of the way ahead. */}
            {(!views || asked || !ahead) && said}
            {ahead && !(views && asked) && <div className="tn-room-ahead">{ahead}</div>}
            {tools}
          </div>
        )}
      </div>
    )
  return (
    <>
      <div className="tn-room-now">
        <div className="tn-room-game">
          <h2>
            <NowName match={match} place={place} chapter={chapter} drafted={drafted} />
          </h2>
        </div>
        {said}
        {ahead && <div className="tn-room-ahead">{ahead}</div>}
        {tools}
      </div>
      {views && <div className="tn-room-views-line">{views}</div>}
    </>
  )
}
