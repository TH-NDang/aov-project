import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react"
import type { ObjectiveKind, PublishedGame, Seat } from "@aov/community-contracts"
import { GameIcon } from "@aov/ui/components/game-icons"
import { fightPlace } from "@aov/ui/lib/fight-places"
import { ObjectiveMark, PlaceMark, useGrown, useObjectiveNoun } from "../../../components/objective-mark"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { clock, referenceName, UNKNOWN_REFERENCE } from "../../../lib/tournament-model"
import type { BarRead, Chapter, MomentKind, WatchFight, WatchMatch, WatchTeam } from "../../../lib/watch-types"
import { fightOutcome, readWords, shortName } from "../../../lib/watch-words"
import { nicknameOf } from "./loadout-names"
import { ReferenceArt } from "./reference-art"
import "./watch-staff-card.css"

const isObjective = (kind: MomentKind): kind is ObjectiveKind => kind !== "KILL" && kind !== "NOTE"

/**
 * What a point of the staff reads, on a card over it whose tip points at the point: when, whose, and what happened. An
 * objective says which it was, Caesar or the dragon once grown by its grown name, and who took it; a kill who killed
 * whom; a fight how it went, where, and what it took; a note its title. A point with nothing marked only says its time.
 * `x` is the point in the window of the staff, `room` the width of the window, which the card stays inside.
 */
export function StaffCard({ read, match, x, room }: { read: BarRead; match: WatchMatch; x: number; room: number }) {
  const { text } = useStreamLocale()
  const grown = useGrown()
  const card = useRef<HTMLDivElement>(null)
  // The card stands over the point, moved inside the window near its ends, its tip still at the point.
  useLayoutEffect(() => {
    const element = card.current
    if (!element) return
    const width = element.offsetWidth
    const left = Math.min(Math.max(0, x - width / 2), Math.max(0, room - width))
    element.style.setProperty("--card-left", `${left}px`)
    element.style.setProperty("--card-tip", `${Math.min(width - 10, Math.max(10, x - left))}px`)
  })
  const { time, what } = readWords(read, match, text, grown)
  const { chapter } = read.cell
  const { moment, fight } = read.mark ?? {}
  let body: ReactNode
  if (fight) body = <FightBody chapter={chapter} match={match} fight={fight} />
  else if (moment) {
    const { kind, team } = moment
    body = (
      <>
        <p className="tn-watch-staff-card-head">
          <b>{time}</b>
          {team && <TeamName match={match} chapter={chapter} team={team} />}
        </p>
        {isObjective(kind) ? (
          <>
            <ObjectiveLine chapter={chapter} kind={kind} at={moment.at} team={team} count={moment.count} />
            {moment.by && <Who game={chapter.game} seat={moment.by} />}
          </>
        ) : kind === "KILL" ? (
          <p className="tn-watch-staff-card-kill">
            {moment.by ? <Who game={chapter.game} seat={moment.by} inline /> : <span>{what}</span>}
            {moment.victim && (
              <>
                <GameIcon name="crossed-swords" size={14} />
                <span className="sr-only">{text("hạ gục", "killed")}</span>
                <Who game={chapter.game} seat={moment.victim} inline />
              </>
            )}
          </p>
        ) : (
          <p className="tn-watch-staff-card-note">{what}</p>
        )}
      </>
    )
  }
  return (
    <div
      ref={card}
      className="tn-watch-staff-card"
      data-plain={!body || undefined}
      style={{ "--x": `${x}px` } as CSSProperties}
      aria-hidden="true"
    >
      {body ?? (
        <p className="tn-watch-staff-card-head">
          {time && <b>{time}</b>}
          {what && <span>{what}</span>}
        </p>
      )}
    </div>
  )
}

/** A team in the colour of the side it played the game on. */
function TeamName({ match, chapter, team }: { match: WatchMatch; chapter: Chapter; team: WatchTeam }) {
  const { logoUrl, logoDarkUrl } = match.teams[team]
  const name = shortName(match, team)
  return (
    <span className="tn-watch-staff-card-team" data-side={chapter.sides[team] || undefined}>
      <StreamImage src={logoUrl} darkSrc={logoDarkUrl} logo name={name} />
      {name}
    </span>
  )
}

/** An objective taken, as its sign and its name, so many of them where several fell at once. */
function ObjectiveLine({
  chapter,
  kind,
  at,
  team,
  count,
}: {
  chapter: Chapter
  kind: ObjectiveKind
  at: number
  team: WatchTeam | null
  count: number
}) {
  const { text } = useStreamLocale()
  const noun = useObjectiveNoun()
  return (
    <span className="tn-watch-staff-card-objective">
      <ObjectiveMark objective={kind} size={16} at={at} side={team && chapter.sides[team]} />
      {text(...noun(kind, at))}
      {count > 1 && <small>×{count}</small>}
    </span>
  )
}

/** The player in a seat over the hero they played; the hero alone while the game names nobody there. */
function Who({ game, seat, inline = false }: { game: PublishedGame; seat: Seat; inline?: boolean }) {
  const { text } = useStreamLocale()
  const participant = game.content.sides
    .find((item) => item.side === seat.side)
    ?.participants.find((item) => item.lane === seat.lane)
  if (!participant) return null
  const hero = referenceName(game.catalog, "heroes", participant.hero, text(...UNKNOWN_REFERENCE))
  const nickname = nicknameOf(game, participant)
  const Box = inline ? "span" : "p"
  return (
    <Box className="tn-watch-staff-card-who" data-side={seat.side}>
      <ReferenceArt
        className="tn-watch-staff-card-face"
        catalog={game.catalog}
        kind="heroes"
        selection={participant.hero}
        peek={false}
      />
      <span>
        <b>{nickname ?? hero}</b>
        {nickname && <small>{hero}</small>}
      </span>
    </Box>
  )
}

/** A fight: its number and the minutes it took, how it went, where, and what each team took in it. */
function FightBody({ chapter, match, fight }: { chapter: Chapter; match: WatchMatch; fight: WatchFight }) {
  const { text } = useStreamLocale()
  const { outcome, count } = fightOutcome(fight, match, text)
  const place = fightPlace(fight.place)
  const taken = fight.taken.flatMap(({ kind, ...item }) => (isObjective(kind) ? [{ ...item, kind }] : []))
  return (
    <>
      <p className="tn-watch-staff-card-head">
        <b>{text(`Giao tranh ${fight.number}`, `Fight ${fight.number}`)}</b>
        <span>
          {clock(fight.from)}–{clock(fight.to)}
        </span>
      </p>
      <p className="tn-watch-staff-card-outcome" data-side={(fight.team && chapter.sides[fight.team]) || undefined}>
        {fight.team && <TeamName match={match} chapter={chapter} team={fight.team} />}
        <b>{fight.team ? text("có lợi", "came out ahead") : outcome}</b>
        {count && <span>{text(`${count} mạng`, `${count} kills`)}</span>}
      </p>
      {(place || fight.place) && (
        <p className="tn-watch-staff-card-place">
          {place && <PlaceMark place={place} size={16} />}
          {place ? text(place.name, place.en) : fight.place}
        </p>
      )}
      {taken.length > 0 && (
        <p className="tn-watch-staff-card-taken">
          {taken.map((item) => (
            <span key={`${item.kind}:${item.team}`}>
              <ObjectiveLine chapter={chapter} kind={item.kind} at={item.at} team={item.team} count={item.count} />
              {item.team && item.team !== fight.team && <small>{shortName(match, item.team)}</small>}
            </span>
          ))}
        </p>
      )}
    </>
  )
}
