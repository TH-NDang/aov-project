import type { ReactNode } from "react"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { startOf } from "../../../lib/watch-follow"
import { told } from "../../../lib/watch-place"
import type { WatchMatch } from "../../../lib/watch-types"
import { gameWords } from "../../../lib/watch-words"
import { currentGame } from "./story-bar"
import { pressWords, StoryWinner } from "./story-cell"
import { playGame } from "./use-story-pointer"
import { WatchStaff } from "./watch-staff"
import "./story-games.css"

/** The story of a match on a phone: the games as tabs that play them, and under them the staff of the one watched. */
export function StoryGames({ match, width }: { match: WatchMatch; width: number }): ReactNode {
  const { text } = useStreamLocale()
  const { story, cuts } = match
  const current = useWatch(currentGame)
  const reached = useWatch((view) => view.reached)
  const done = useWatch((view) => view.done)
  const length = useWatch((view) => view.length)
  return (
    <div className="tn-story-games" role="group" aria-label={text("Các ván trong video", "The games in the video")}>
      <div className="tn-story-list">
        {story.chapters.map((chapter) => {
          const own = chapter.index === current
          const known = told(story, chapter, reached, done)
          const words = (
            <>
              {own ? gameWords(chapter.number, text) : chapter.number}
              {known && <StoryWinner match={match} chapter={chapter} />}
            </>
          )
          return chapter.video && startOf(chapter, cuts, length) != null ? (
            <button
              key={chapter.index}
              type="button"
              aria-current={own || undefined}
              aria-label={pressWords(match, chapter, length, known, text)}
              onClick={() => playGame(chapter, cuts)}
            >
              {words}
            </button>
          ) : (
            <span key={chapter.index} aria-current={own || undefined}>
              {words}
            </span>
          )
        })}
      </div>
      <WatchStaff match={match} width={width} size="phone" />
    </div>
  )
}
