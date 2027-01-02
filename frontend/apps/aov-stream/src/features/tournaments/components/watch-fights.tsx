import { useEffect, useRef } from "react"
import type { ObjectiveKind } from "@aov/community-contracts"
import { fightPlace } from "@aov/ui/lib/fight-places"
import { ObjectiveMark, PlaceMark } from "../../../components/objective-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { watch } from "../../../components/watch-session"
import { clock } from "../../../lib/tournament-model"
import { fightOn } from "../../../lib/watch-place"
import { leadIn } from "../../../lib/watch-story"
import type { Chapter, MomentKind, WatchFight, WatchMatch, WatchTeam } from "../../../lib/watch-types"
import { fightOutcome, fightTook, fightWords } from "../../../lib/watch-words"
import { MomentShare } from "./moment-share"
import "./watch-fights.css"

const isObjective = (kind: MomentKind): kind is ObjectiveKind => kind !== "KILL" && kind !== "NOTE"

/** The team that came out ahead by its logo; both teams', one over the other, where neither did. */
function Ahead({ match, team }: { match: WatchMatch; team: WatchTeam | null }) {
  const shown: WatchTeam[] = team ? [team] : ["A", "B"]
  return (
    <span className="tn-room-fight-ahead" data-both={!team || undefined}>
      {shown.map((own) => {
        const { logoUrl, logoDarkUrl, name } = match.teams[own]
        return <StreamImage key={own} src={logoUrl} darkSrc={logoDarkUrl} logo name={name} />
      })}
    </span>
  )
}

/**
 * One teamfight, read as a sentence: when it began, who came out ahead and by how many lives, and under it where it was
 * and what was taken. Pressed, its video plays.
 */
function Fight({ match, chapter, fight, on }: { match: WatchMatch; chapter: Chapter; fight: WatchFight; on: boolean }) {
  const { text } = useStreamLocale()
  const { video, number } = chapter
  const { second } = fight
  const { outcome, count } = fightOutcome(fight, match, text)
  const place = fightPlace(fight.place)
  const where = place ? text(place.name, place.en) : fight.place
  const words = `${clock(fight.from)}–${clock(fight.to)}: ${fightWords(fight, match, text)}`
  const took = fightTook(fight, match, text, { told: fight.team })
  const taken = fight.taken.flatMap(({ kind, at, team }, index) =>
    isObjective(kind) ? [{ kind, at, side: team ? chapter.sides[team] : undefined, said: took[index]! }] : [],
  )
  const body = (
    <>
      <time>{clock(fight.from)}</time>
      <Ahead match={match} team={fight.team} />
      <span className="tn-room-fight-say">
        <span className="tn-room-fight-outcome">
          <span>{outcome}</span>
          {count && <b>{count}</b>}
          {fight.highlight && (
            <span className="tn-room-fight-star">
              <StreamIcon name="star" size={13} />
            </span>
          )}
        </span>
        {(where || taken.length > 0 || fight.trade) && (
          <span className="tn-room-fight-facts">
            {fight.trade && <span>{text("không ai chết", "nobody died")}</span>}
            {where && (
              <span>
                {place && <PlaceMark place={place} size={14} />}
                {where}
              </span>
            )}
            {taken.map(({ kind, at, said }) => (
              <span key={said}>
                <ObjectiveMark objective={kind} size={14} at={at} />
                {said}
              </span>
            ))}
          </span>
        )}
      </span>
    </>
  )
  return (
    <li className="tn-room-fight" data-on={on || undefined}>
      {video && second != null ? (
        <button
          type="button"
          className="tn-room-fight-body"
          aria-current={on || undefined}
          onClick={() => watch.go({ video, second: leadIn(second), game: number })}
        >
          <span className="sr-only">{text(`Xem giao tranh ${words}`, `Watch the fight ${words}`)}</span>
          <span className="tn-room-fight-parts" aria-hidden="true">
            {body}
          </span>
        </button>
      ) : (
        <div className="tn-room-fight-body">
          <span className="sr-only">{words}</span>
          <span className="tn-room-fight-parts" aria-hidden="true">
            {body}
          </span>
        </div>
      )}
      <MomentShare
        game={chapter.game}
        address={{ game: number, fight: fight.from }}
        label={text(`Chia sẻ giao tranh ${clock(fight.from)}`, `Share the fight at ${clock(fight.from)}`)}
        className="tn-room-icon tn-room-fight-share"
        size={16}
      />
    </li>
  )
}

/** The fight on screen is kept in view where the list scrolls by itself; the page under a phone's video is never moved. */
function useKept(current: number | null) {
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const box = list.current?.closest(".tn-room-body")
    const row = current == null ? null : list.current?.children[current - 1]
    if (!box || !row || box.scrollHeight <= box.clientHeight) return
    const [outer, inner] = [box.getBoundingClientRect(), row.getBoundingClientRect()]
    const room = (outer.height - inner.height) / 2
    if (inner.top < outer.top || inner.bottom > outer.bottom) box.scrollTop += inner.top - outer.top - room
  }, [current])
  return list
}

/**
 * The teamfights of a game beside its video, in the order they began, each to be watched or shared; the one on screen
 * is marked.
 */
export function WatchFights({ match, chapter }: { match: WatchMatch; chapter: Chapter }) {
  const { text } = useStreamLocale()
  const on = useWatch((view) => {
    const fight = view.place?.chapter === chapter ? fightOn(view.place) : null
    return fight?.number ?? null
  })
  const list = useKept(on)
  if (!chapter.fights.length)
    return (
      <p className="tn-room-fact">
        {text("Ván này chưa ghi giao tranh nào.", "No teamfight of this game is recorded yet.")}
      </p>
    )
  return (
    <ol ref={list} className="tn-room-fights" aria-label={text("Các giao tranh của ván", "Teamfights of the game")}>
      {chapter.fights.map((fight) => (
        <Fight key={fight.number} match={match} chapter={chapter} fight={fight} on={fight.number === on} />
      ))}
    </ol>
  )
}
