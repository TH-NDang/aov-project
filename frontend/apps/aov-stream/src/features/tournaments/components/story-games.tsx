import { useLayoutEffect, useRef, type ReactNode } from "react"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { startOf } from "../../../lib/watch-follow"
import type { WatchMatch } from "../../../lib/watch-types"
import { currentGame } from "./story-bar"
import { pressWords, StoryWinner } from "./story-cell"
import { playGame } from "./use-story-pointer"
import { WatchStaff } from "./watch-staff"
import "./story-games.css"

/** The steps a row of tabs takes to fit its place, the roomiest first (story-games.css); past the last it scrolls. */
const FITS = 3

/**
 * The games of a match as tabs that play them, each with the logo of its winner once it is over; the game the video is
 * in names itself in full where there is room. What holds them says how large they are; a row too long for its place,
 * such as the seven games of a best of seven beside the video, grows tighter, and past that scrolls to that game.
 */
export function GameTabs({ match }: { match: WatchMatch }): ReactNode {
  const { text } = useStreamLocale()
  const { story, cuts } = match
  const current = useWatch(currentGame)
  const length = useWatch((view) => view.length)
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const row = list.current
    if (!row) return
    const fit = () => {
      for (let step = 0; step < FITS; step++) {
        row.dataset.fit = String(step)
        if (row.scrollWidth <= row.clientWidth) return
      }
    }
    fit()
    const watcher = new ResizeObserver(fit)
    watcher.observe(row)
    void document.fonts?.ready.then(fit)
    return () => watcher.disconnect()
  }, [story.chapters.length])
  useLayoutEffect(() => {
    const row = list.current
    const tab = row?.querySelector<HTMLElement>("[aria-current]")
    if (row && tab && row.scrollWidth > row.clientWidth)
      row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2
  }, [current])
  return (
    <div
      ref={list}
      className="tn-story-list"
      role="group"
      aria-label={text("Các ván trong video", "The games in the video")}
    >
      {story.chapters.map((chapter) => {
        const own = chapter.index === current
        // The game the video is in is named in full where there is room for the word.
        const words = (
          <>
            {own ? (
              <span>
                <span className="tn-story-word">{text("Ván ", "Game ")}</span>
                {chapter.number}
              </span>
            ) : (
              chapter.number
            )}
            <StoryWinner match={match} chapter={chapter} />
          </>
        )
        return chapter.video && startOf(chapter, cuts, length) != null ? (
          <button
            key={chapter.index}
            type="button"
            aria-current={own || undefined}
            aria-label={pressWords(match, chapter, length, text)}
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
  )
}

/** The story of a match on a phone: the games as tabs that play them, and under them the staff of the one watched. */
export function StoryGames({ match, width }: { match: WatchMatch; width: number }): ReactNode {
  return (
    <div className="tn-story-games">
      <GameTabs match={match} />
      <WatchStaff match={match} width={width} size="phone" />
    </div>
  )
}
