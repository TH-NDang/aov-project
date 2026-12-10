import type { ReactNode } from "react"
import type { PublishedGame, Side, TimelineEvent } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { FoldButton } from "../../../components/fold-button"
import { ObjectiveMark } from "../../../components/objective-mark"
import { useStreamLocale } from "../../../components/stream-locale"
import { WatchLink } from "../../../components/watch-link"
import { timelineRows, type TimelineRow } from "../../../lib/series-model"
import { clock } from "../../../lib/tournament-model"
import { useFold } from "../../../lib/use-fold"
import { momentAt } from "../../../lib/watch-rows"
import { timedGame } from "../../../lib/watch-story"
import { GameTrack, useTakenName } from "./game-track"
import "./game-moments.css"

/** Moments shown before the reader asks for the rest. */
const PREVIEW = 12

/** What happened in a moment, with the team it belongs to, as it reads inside a sentence. */
export function useMomentWords(game: PublishedGame) {
  const { text } = useStreamLocale()
  const takenName = useTakenName()
  const teamOf = (side: Side | null) => {
    const team = game.teams[game.content.sides.find((item) => item.side === side)?.teamId ?? ""]
    return team?.shortName || team?.name
  }
  return ({ event, side }: Pick<TimelineRow, "event" | "side">) => {
    if (event.kind !== "OBJECTIVE") return event.title || text("diễn biến", "a moment")
    const taken = text(...takenName(event.objective ?? "OTHER", event.atSeconds))
    return [teamOf(side), taken.charAt(0).toLocaleLowerCase("vi-VN") + taken.slice(1)].filter(Boolean).join(" ")
  }
}

/** What happened in a moment: the objective taken, or the title of a note. */
export function Moment({ event }: { event: TimelineEvent }) {
  const { text } = useStreamLocale()
  const takenName = useTakenName()
  if (event.kind !== "OBJECTIVE") return <b>{event.title}</b>
  return (
    <b className="tn-moment-taken">
      <ObjectiveMark objective={event.objective ?? "OTHER"} size={16} at={event.atSeconds} />
      {text(...takenName(event.objective ?? "OTHER", event.atSeconds))}
    </b>
  )
}

/**
 * The moments of a game recorded before its fights were, from the first to the last, each on the side of the team it
 * belongs to. Objectives alone are marks along the length of the game where the page is wide. Where every second of
 * the game is known in its video, a moment leads there. Nothing shows while none is recorded.
 */
export function GameMoments({ game }: { game: PublishedGame }) {
  const { text } = useStreamLocale()
  const layout = usePageLayout()
  const wordsOf = useMomentWords(game)
  const rows = timelineRows(game)
  const fold = useFold(rows, PREVIEW, "moments")
  if (!rows.length) return null
  const { seriesId, number } = game.content
  const labelOf = timedGame(game)
    ? (row: Pick<TimelineRow, "event" | "side">) => {
        const [at, words] = [clock(row.event.atSeconds), wordsOf(row)]
        const label = text(`Xem lúc ${at}: ${words}`, `Watch at ${at}: ${words}`)
        return [label, row.event.note].filter(Boolean).join("\n")
      }
    : null
  const first = game.series.teamAId === game.content.sides.find((side) => side.side === "BLUE")?.teamId ? "BLUE" : "RED"
  const second = first === "BLUE" ? "RED" : "BLUE"
  if (layout === "wide" && rows.every(({ event, side }) => event.kind === "OBJECTIVE" && side))
    return (
      <section className="tn-block" aria-labelledby="game-timeline">
        <div className="tn-heading">
          <h2 id="game-timeline">{text("Diễn biến", "Timeline")}</h2>
        </div>
        <GameTrack game={game} rows={rows} order={[first, second]} labelOf={labelOf} />
      </section>
    )
  return (
    <section className="tn-block" aria-labelledby="game-timeline">
      <div className="tn-heading">
        <h2 id="game-timeline">{text("Diễn biến", "Timeline")}</h2>
      </div>
      <ol className="tn-moments">
        {fold.rows.map(({ event, side }) => {
          const row: ReactNode = (
            <>
              <span className="tn-moment">
                <Moment event={event} />
                {event.note && <small>{event.note}</small>}
              </span>
              <span className="tn-moment-time">
                <time>{clock(event.atSeconds)}</time>
              </span>
            </>
          )
          return (
            <li
              key={event.id}
              data-side={side ?? undefined}
              data-slot={side == null ? undefined : side === first ? "a" : "b"}
            >
              {labelOf ? (
                <WatchLink
                  seriesId={seriesId}
                  game={number}
                  at={momentAt(event)}
                  label={labelOf({ event, side })}
                  className="tn-moment-row"
                >
                  {row}
                </WatchLink>
              ) : (
                <span className="tn-moment-row">{row}</span>
              )}
            </li>
          )
        })}
      </ol>
      <FoldButton fold={fold} more={text(`Xem thêm ${fold.rest} diễn biến`, `Show ${fold.rest} more`)} />
    </section>
  )
}
