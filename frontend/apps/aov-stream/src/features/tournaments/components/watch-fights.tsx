import { useEffect, useRef } from "react"
import type { ObjectiveKind } from "@aov/community-contracts"
import { fightPlace } from "@aov/ui/lib/fight-places"
import { ObjectiveMark, PlaceMark, useObjectiveNoun } from "../../../components/objective-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { useWatch } from "../../../components/use-watch"
import { watch } from "../../../components/watch-session"
import { clock } from "../../../lib/tournament-model"
import { fightOn, teamsDown } from "../../../lib/watch-place"
import { leadIn } from "../../../lib/watch-story"
import type { Chapter, MomentKind, WatchFight, WatchMatch, WatchTeam } from "../../../lib/watch-types"
import { fightOutcome, fightWords, shortName } from "../../../lib/watch-words"
import { MomentShare } from "./moment-share"
import "./watch-fights.css"

const isObjective = (kind: MomentKind): kind is ObjectiveKind => kind !== "KILL" && kind !== "NOTE"

/** What a team took in a fight, as the signs of it; each says what it was when pointed at. */
function Taken({ chapter, fight, team }: { chapter: Chapter; fight: WatchFight; team: WatchTeam }) {
  const { text } = useStreamLocale()
  const noun = useObjectiveNoun()
  return (
    <span className="tn-room-fight-took">
      {fight.taken.map(({ kind, count, team: owner, at }) => {
        if (owner !== team || !isObjective(kind)) return null
        return (
          <Tip key={kind} label={text(...noun(kind, at))}>
            <span>
              <ObjectiveMark objective={kind} size={16} at={at} side={chapter.sides[team]} />
              {count > 1 && <small>×{count}</small>}
            </span>
          </Tip>
        )
      })}
    </span>
  )
}

/**
 * The lives both teams took, face to face as on the board over the lineups: the count of the team on the left, that of
 * the one on the right, and between them one line in the colours of their sides, parted as the lives were. Nothing was
 * lost in a trade of skills, and where nobody counted only who came out ahead is said.
 */
function Lives({
  match,
  chapter,
  fight,
  order: [left, right],
}: {
  match: WatchMatch
  chapter: Chapter
  fight: WatchFight
  order: [WatchTeam, WatchTeam]
}) {
  const { text } = useStreamLocale()
  const { lives, trade, team } = fight
  if (trade || !lives)
    return (
      <span className="tn-room-fight-said">
        {trade
          ? text("Trao đổi chiêu, không ai chết", "Skills traded, nobody died")
          : fightOutcome(fight, match, text).outcome}
      </span>
    )
  const none = lives[left] + lives[right] === 0
  const part = (own: WatchTeam) =>
    (none || lives[own] > 0) && (
      <i data-side={(!none && chapter.sides[own]) || undefined} style={{ flexGrow: lives[own] || 1 }} />
    )
  const side = (own: WatchTeam) => (
    <span className="tn-room-fight-team" data-ahead={team === own || undefined}>
      <small>{shortName(match, own)}</small>
      <b>{lives[own]}</b>
    </span>
  )
  return (
    <span className="tn-room-fight-lives">
      {side(left)}
      <span className="tn-room-fight-bar">
        {part(left)}
        {part(right)}
      </span>
      {side(right)}
    </span>
  )
}

/**
 * One teamfight: when and where, and the kills of the game once it was over; the lives both teams took in it; and what
 * each took with them. Pressed, its video plays.
 */
function Fight({
  match,
  chapter,
  fight,
  order,
  on,
}: {
  match: WatchMatch
  chapter: Chapter
  fight: WatchFight
  order: [WatchTeam, WatchTeam]
  on: boolean
}) {
  const { text } = useStreamLocale()
  const { video, number } = chapter
  const { second, board } = fight
  const [left, right] = order
  const place = fightPlace(fight.place)
  const where = place ? text(place.name, place.en) : fight.place
  const words = `${clock(fight.from)}–${clock(fight.to)}: ${fightWords(fight, match, text)}`
  const taken = fight.taken.some(({ kind }) => isObjective(kind))
  const kills = board && {
    short: text(`mạng ${board[left]}–${board[right]}`, `kills ${board[left]}–${board[right]}`),
    whole: text(
      `Tỉ số mạng sau giao tranh: ${shortName(match, left)} ${board[left]}, ${shortName(match, right)} ${board[right]}`,
      `Kills after the fight: ${shortName(match, left)} ${board[left]}, ${shortName(match, right)} ${board[right]}`,
    ),
  }
  const body = (
    <>
      <span className="tn-room-fight-head">
        <span className="tn-room-fight-time">
          {second != null && <StreamIcon name="play" size={10} />}
          <time>{clock(fight.from)}</time>
        </span>
        {where && (
          <span className="tn-room-fight-place">
            {place && <PlaceMark place={place} size={14} />}
            <span>{where}</span>
          </span>
        )}
        {fight.highlight && (
          <span className="tn-room-fight-star">
            <StreamIcon name="star" size={13} />
          </span>
        )}
        {kills && (
          <Tip label={kills.whole}>
            <span className="tn-room-fight-board">{kills.short}</span>
          </Tip>
        )}
      </span>
      <Lives match={match} chapter={chapter} fight={fight} order={order} />
      {taken && (
        <span className="tn-room-fight-foot">
          <Taken chapter={chapter} fight={fight} team={left} />
          <Taken chapter={chapter} fight={fight} team={right} />
        </span>
      )}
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
 * is marked. The team on the blue side stands on the left, as on the board of the lineups.
 */
export function WatchFights({ match, chapter }: { match: WatchMatch; chapter: Chapter }) {
  const { text } = useStreamLocale()
  const on = useWatch((view) => {
    const fight = view.place?.chapter === chapter ? fightOn(view.place) : null
    return fight?.number ?? null
  })
  const list = useKept(on)
  const order = teamsDown(chapter)
  if (!chapter.fights.length)
    return (
      <p className="tn-room-fact">
        {text("Ván này chưa ghi giao tranh nào.", "No teamfight of this game is recorded yet.")}
      </p>
    )
  return (
    <ol ref={list} className="tn-room-fights" aria-label={text("Các giao tranh của ván", "Teamfights of the game")}>
      {chapter.fights.map((fight) => (
        <Fight
          key={fight.number}
          match={match}
          chapter={chapter}
          fight={fight}
          order={order}
          on={fight.number === on}
        />
      ))}
    </ol>
  )
}
