import type { CSSProperties } from "react"
import type { ObjectiveKind, PublishedGame, Side } from "@aov/community-contracts"
import { ObjectiveMark, useGrown } from "../../../components/objective-mark"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { WatchLink } from "../../../components/watch-link"
import type { FightRow } from "../../../lib/fight-story"
import { BARE_MARK, trackLanes, type TimelineRow } from "../../../lib/series-model"
import { clock } from "../../../lib/tournament-model"
import { momentAt } from "../../../lib/watch-rows"
import "./game-track.css"

const OBJECTIVE_NAMES: Record<ObjectiveKind, readonly [string, string]> = {
  DARK_SLAYER: ["Hạ tà thần Caesar", "Took the Dark Slayer"],
  ABYSSAL_DRAGON: ["Hạ Rồng", "Took the Abyssal Dragon"],
  BOSS: ["Hạ boss", "Took the boss"],
  TURRET: ["Phá trụ", "Destroyed a tower"],
  BASE: ["Phá nhà chính", "Destroyed the base"],
  OTHER: ["Chiếm mục tiêu", "Took an objective"],
}
/** What taking Caesar or the dragon once grown is called, whichever later form it was. */
const GROWN_NAMES: Partial<Record<ObjectiveKind, readonly [string, string]>> = {
  DARK_SLAYER: ["Hạ Caesar tiến hóa", "Took an evolved Dark Slayer"],
  ABYSSAL_DRAGON: ["Hạ Rồng tiến hóa", "Took an evolved Abyssal Dragon"],
}

/** What taking an objective at a second of its game is called: Caesar or the dragon once grown by its grown name. */
export function useTakenName() {
  const grown = useGrown()
  return (kind: ObjectiveKind, at: number) => (grown(kind, at) && GROWN_NAMES[kind]) || OBJECTIVE_NAMES[kind]
}

/** A fight on the line of time: the half of the team that came out ahead, nothing for an even one, and its words. */
export type TrackFight = { row: FightRow; slot: "a" | "b" | null; label: string }

/**
 * The objectives of a game along the time it took, one team above the line and the other below it. `order` is the side
 * drawn above, then the one below. With `labelOf`, which says what watching a moment shows, each leads into the video.
 * `fights` stand on the line itself, each leading to its card further down the page.
 */
export function GameTrack({
  game,
  rows,
  order,
  labelOf,
  fights = [],
}: {
  game: PublishedGame
  rows: TimelineRow[]
  order: [Side, Side]
  labelOf: ((row: Pick<TimelineRow, "event" | "side">) => string) | null
  fights?: TrackFight[]
}) {
  const { text } = useStreamLocale()
  const takenName = useTakenName()
  const { seriesId, number } = game.content
  const last = Math.max(rows.at(-1)?.event.atSeconds ?? 0, fights.at(-1)?.row.fight.toSeconds ?? 0)
  const seconds = Math.max(game.content.durationSeconds ?? 0, last, 1)
  // Over the list of the fights, which has every time, the marks go without theirs and stand closer.
  const bare = fights.length > 0
  const lanes = trackLanes(rows, seconds, bare ? BARE_MARK : undefined)
  const grown = useGrown()
  // One entry of the legend for each objective taken, and one more for Caesar or the dragon taken once grown.
  const legend = rows.reduce<{ kind: ObjectiveKind; at: number }[]>((list, { event }) => {
    const [kind, at] = [event.objective ?? "OTHER", event.atSeconds]
    if (!list.some((item) => item.kind === kind && grown(kind, item.at) === grown(kind, at))) list.push({ kind, at })
    return list
  }, [])
  // A mark every two minutes, or every five of a long game.
  const step = seconds > 20 * 60 ? 300 : 120
  const marks = Array.from({ length: Math.floor((seconds - 1) / step) }, (_, index) => (index + 1) * step)
  return (
    <div className="tn-objectives" data-bare={bare || undefined}>
      <ul className="tn-objectives-legend">
        {legend.map(({ kind, at }) => (
          <li key={`${kind}:${grown(kind, at)}`}>
            <ObjectiveMark objective={kind} size={16} at={at} />
            {text(...takenName(kind, at))}
          </li>
        ))}
      </ul>
      {order.map((side, at) => {
        const team = game.teams[game.content.sides.find((item) => item.side === side)?.teamId ?? ""]
        const name =
          team?.shortName ||
          team?.name ||
          (side === "BLUE" ? text("Bên xanh", "Blue side") : text("Bên đỏ", "Red side"))
        const { marks: events, levels } = lanes[side]
        return (
          <section
            key={side}
            className="tn-objectives-lane"
            data-side={side}
            data-at={at === 0 ? "above" : "below"}
            style={{ "--levels": levels } as CSSProperties}
          >
            <h3>
              <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={name} />
              {name}
              <small>{text(`${events.length} mục tiêu`, `${events.length} objectives`)}</small>
            </h3>
            <ol>
              {events.map(({ event, share, level }) => {
                const kind = event.objective ?? "OTHER"
                const named = text(...takenName(kind, event.atSeconds))
                const at = clock(event.atSeconds)
                const mark = (
                  <>
                    <span>
                      <ObjectiveMark objective={kind} size={18} at={event.atSeconds} />
                      <span className="sr-only">{named}</span>
                    </span>
                    {!bare && <time>{at}</time>}
                  </>
                )
                return (
                  <li key={event.id} style={{ "--at": share, "--level": level } as CSSProperties}>
                    {labelOf ? (
                      <WatchLink
                        seriesId={seriesId}
                        game={number}
                        at={momentAt(event)}
                        label={labelOf({ event, side })}
                        className="tn-objectives-mark"
                      >
                        {mark}
                      </WatchLink>
                    ) : (
                      <Tip label={[`${at} ${named}`, event.note].filter(Boolean).join(" · ")}>
                        <span className="tn-objectives-mark">{mark}</span>
                      </Tip>
                    )}
                  </li>
                )
              })}
            </ol>
          </section>
        )
      })}
      <div className="tn-objectives-line" data-fights={bare || undefined}>
        {/* Where fights stand on the line, its minutes are notches and their numbers stand under it all. */}
        {marks.map((mark) => (
          <span key={mark} style={{ "--at": mark / seconds } as CSSProperties} aria-hidden="true">
            {!bare && `${mark / 60}′`}
          </span>
        ))}
        {bare && (
          <ol aria-label={text("Giao tranh", "Fights")}>
            {fights.map(({ row, slot, label }) => (
              <li
                key={row.fight.id}
                style={
                  {
                    "--from": row.fight.fromSeconds / seconds,
                    "--to": Math.min(1, row.fight.toSeconds / seconds),
                  } as CSSProperties
                }
              >
                <Tip label={label}>
                  <a
                    href={`#${game.id}-fight-${row.number}`}
                    className="tn-objectives-fight"
                    data-slot={slot ?? undefined}
                    data-side={row.ahead ?? undefined}
                    data-highlight={row.fight.highlight || undefined}
                    aria-label={label}
                  >
                    {row.number}
                  </a>
                </Tip>
              </li>
            ))}
          </ol>
        )}
      </div>
      {bare && (
        <p className="tn-objectives-minutes" aria-hidden="true">
          {marks.map((mark) => (
            <span key={mark} style={{ "--at": mark / seconds } as CSSProperties}>{`${mark / 60}′`}</span>
          ))}
        </p>
      )}
    </div>
  )
}
