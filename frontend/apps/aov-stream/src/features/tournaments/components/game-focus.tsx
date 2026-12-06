import { useId, useState, type KeyboardEvent, type ReactNode } from "react"
import type { PublishedGame } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { watch } from "../../../components/watch-session"
import { mvpOf } from "../../../lib/crew-model"
import { clock } from "../../../lib/tournament-model"
import { startOf } from "../../../lib/watch-follow"
import { told } from "../../../lib/watch-place"
import { targetOf } from "../../../lib/watch-routes"
import { timed, type Chapter, type WatchMatch, type WatchTarget } from "../../../lib/watch-types"
import { gameWords, shortName } from "../../../lib/watch-words"
import { MvpFact } from "./competition-people"
import { EquipmentEvents } from "./equipment-events"
import { GameLineup } from "./game-lineup"
import { GamePatchName } from "./game-patch-name"
import { GameTimeline } from "./game-timeline"
import { currentGame } from "./story-bar"
import { StoryWinner } from "./story-cell"
import { playGame } from "./use-story-pointer"
import "./game-focus.css"

/** The game as one who has not seen its end knows it: nobody has won it yet, and nobody was its MVP. */
const untold = (game: PublishedGame): PublishedGame => ({
  ...game,
  content: { ...game.content, winner: null, mvpPlayerId: null },
})

/** Plays a game from its beginning: in the video of its match where that is open, else opening it there. */
function watchGame(film: WatchMatch, chapter: Chapter) {
  const view = watch.view()
  if (view.match?.seriesId === film.seriesId && view.player !== "CLOSED") return playGame(chapter, film.cuts)
  const target = targetOf(film, { game: chapter.number, at: null, second: null }, view.length)
  if (target) watch.open(film, target, view.length)
}

/** The tab an arrow key leads to from the one chosen. */
function tabBy(key: string, at: number, count: number) {
  if (key === "ArrowLeft") return Math.max(0, at - 1)
  if (key === "ArrowRight") return Math.min(count - 1, at + 1)
  if (key === "Home") return 0
  return key === "End" ? count - 1 : null
}

/**
 * The game of a match that its page is about while its video is on the page: the one the video is in, or one picked
 * here until the video goes into another. What it shows is that game's alone: its draft, what was built and bought.
 * While the video is open, who won a game and who was its MVP wait until the video has shown its end, as a game whose
 * time in the video is not known waits until the video has gone past it. A game picked here that the video is not in
 * can be watched from its beginning. On a phone the tabs under the video are the page's too, and it shows the game the
 * video is in. `address` names the game the page was opened at.
 */
export function GameFocus({ film, address }: { film: WatchMatch; address: WatchTarget | null }): ReactNode {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const { story, cuts, seriesId } = film
  const { chapters } = story
  const base = useId()
  const inVideo = useWatch((view) =>
    view.match?.seriesId === seriesId && view.player !== "CLOSED" ? currentGame(view) : null,
  )
  const reached = useWatch((view) => view.reached)
  const done = useWatch((view) => view.done)
  const length = useWatch((view) => view.length)
  const first = Math.max(
    0,
    chapters.findIndex(({ number }) => number === address?.game),
  )
  // A game picked here stands until the video goes into another one.
  const [picked, setPicked] = useState({ index: first, with: inVideo })
  const follows = compact && inVideo != null
  const at = picked.with === inVideo && !follows ? picked.index : (inVideo ?? picked.index)
  const shown = Math.min(chapters.length - 1, at)
  const chapter = chapters[shown]
  if (!chapter) return null
  const { game } = chapter
  const known = (other: Chapter) =>
    inVideo == null || told(story, other, reached, done) || (!timed(other) && other.index < inVideo)
  const result = known(chapter)
  const mvp = result ? mvpOf(game.content.mvpPlayerId, game.players) : null
  const pick = (index: number) => setPicked({ index, with: inVideo })
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    const to = tabBy(event.key, shown, chapters.length)
    if (to == null) return
    event.preventDefault()
    pick(to)
    document.getElementById(`${base}-${to}`)?.focus()
  }
  const playable = !!chapter.video && startOf(chapter, cuts, length) != null && inVideo !== shown
  const tabbed = chapters.length > 1 && !follows
  return (
    <div className="tn-focus">
      <div className="tn-focus-head">
        {tabbed ? (
          <div
            className="tn-focus-tabs"
            role="tablist"
            aria-label={text("Các ván của trận", "The games of the match")}
            onKeyDown={keys}
          >
            {chapters.map((other) => {
              const { index, number, winner } = other
              const won = winner && known(other) ? shortName(film, winner) : null
              return (
                <button
                  key={index}
                  id={`${base}-${index}`}
                  type="button"
                  role="tab"
                  aria-selected={index === shown}
                  aria-controls={`${base}-panel`}
                  tabIndex={index === shown ? 0 : -1}
                  onClick={() => pick(index)}
                >
                  {won && <StoryWinner match={film} chapter={other} />}
                  <span>
                    <strong>
                      {index === inVideo && <StreamIcon name="play" size={11} />}
                      {gameWords(number, text)}
                    </strong>
                    <small>
                      {index === inVideo && (
                        <span className="sr-only">{text("đang trong video, ", "in the video, ")}</span>
                      )}
                      {won && <span className="sr-only">{text(`${won} thắng, `, `won by ${won}, `)}</span>}
                      {other.length == null ? "–" : clock(other.length)}
                    </small>
                  </span>
                </button>
              )
            })}
          </div>
        ) : (
          <strong className="tn-focus-one">
            {shown === inVideo && <StreamIcon name="play" size={12} />}
            {gameWords(chapter.number, text)}
          </strong>
        )}
        <p className="tn-focus-facts">
          <GamePatchName game={game} />
          {mvp && <MvpFact label={text("MVP ván", "Game MVP")} player={mvp} />}
          {playable && (
            <button type="button" className="tn-focus-play" onClick={() => watchGame(film, chapter)}>
              <StreamIcon name="play" size={14} />
              {text(`Xem ván ${chapter.number}`, `Watch game ${chapter.number}`)}
            </button>
          )}
        </p>
      </div>
      <div
        className="tn-focus-panel"
        id={`${base}-panel`}
        role={tabbed ? "tabpanel" : undefined}
        aria-labelledby={tabbed ? `${base}-${shown}` : undefined}
      >
        <GameLineup key={game.id} game={result ? game : untold(game)} />
        {/* A game the video has no times for shows how it went here, as its marks have no place under the video. */}
        {!timed(chapter) && result && <GameTimeline game={game} />}
        <EquipmentEvents game={game} />
      </div>
    </div>
  )
}
