import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { watch } from "../../../components/watch-session"
import { clock } from "../../../lib/tournament-model"
import type { WatchMatch, WatchTeam } from "../../../lib/watch-types"
import { gameWords, shortName } from "../../../lib/watch-words"
import { ResultFace } from "./result-mark"
import "./story-tabs.css"

/** The tab an arrow key leads to from the one that has the focus. */
function tabBy(key: string, at: number, count: number) {
  if (key === "ArrowLeft") return (at - 1 + count) % count
  if (key === "ArrowRight") return (at + 1) % count
  if (key === "Home") return 0
  return key === "End" ? count - 1 : null
}

const other = (team: WatchTeam): WatchTeam => (team === "A" ? "B" : "A")

/** A team's logo in a tab, with VICTORY or DEFEAT once the game's result may be shown; the first team on the left. */
function StoryFace({ match, team, won }: { match: WatchMatch; team: WatchTeam; won: boolean }) {
  const { logoUrl, logoDarkUrl } = match.teams[team]
  return (
    <ResultFace
      side={team === "A" ? "a" : "b"}
      won={won}
      logo={<StreamImage src={logoUrl} darkSrc={logoDarkUrl} logo name={shortName(match, team)} />}
    />
  )
}

/**
 * The games of a video without times. A tab chooses whose line-ups stand beside the video; the video only changes with
 * it when the game has one of its own. How both teams came out is shown for the games before the chosen one only.
 */
export function StoryTabs({ match, phone }: { match: WatchMatch; phone: boolean }): ReactNode {
  const { text } = useStreamLocale()
  const { chapters } = match.story
  const chosen = useWatch((view) => view.chosen)
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const row = list.current
    const tab = row?.querySelector<HTMLElement>("[aria-selected=true]")
    if (row && tab) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2
  }, [chosen, phone])
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const tabs = [...event.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")]
    const to = tabBy(
      event.key,
      tabs.findIndex((tab) => tab === event.target),
      tabs.length,
    )
    if (to == null) return
    event.preventDefault()
    tabs[to]?.focus()
  }
  return (
    <div
      ref={list}
      className="tn-story-tabs open-tabs"
      data-phone={phone || undefined}
      role="tablist"
      aria-label={text("Các ván của trận", "The games of the match")}
      onKeyDown={move}
    >
      {chapters.map((chapter) => {
        const { index, number, length, winner } = chapter
        const known = index < chosen && winner
        return (
          <button
            key={index}
            type="button"
            role="tab"
            aria-selected={index === chosen}
            tabIndex={index === chosen ? 0 : -1}
            onClick={() => watch.choose(index)}
          >
            {known && <StoryFace match={match} team="A" won={winner === "A"} />}
            <span>
              {gameWords(number, text)}
              <small>
                {known && (
                  <span className="sr-only">
                    {text(
                      `${shortName(match, winner)} thắng, ${shortName(match, other(winner))} thua, `,
                      `${shortName(match, winner)} won, ${shortName(match, other(winner))} lost, `,
                    )}
                  </span>
                )}
                {length != null && <StreamIcon name="timer" size={12} />}
                {length == null ? "–" : clock(length)}
              </small>
            </span>
            {known && <StoryFace match={match} team="B" won={winner === "B"} />}
          </button>
        )
      })}
    </div>
  )
}
