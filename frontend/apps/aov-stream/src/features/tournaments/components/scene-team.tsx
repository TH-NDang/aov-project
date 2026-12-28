import type { ReactNode } from "react"
import { Link } from "react-router"
import type { SceneCoach, SceneMember } from "@aov/community-contracts"
import { HeroLaneIcon } from "@aov/ui/components/hero-marks"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { DivisionMark } from "../../../components/division-mark"
import { GoLink } from "../../../components/go-link"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { ShortTeamName } from "../../../components/team-name"
import { matchUnderway } from "../../../lib/competition-model"
import { teamEndWords } from "../../../lib/end-words"
import { competitionMatchHref } from "../../../lib/match-model"
import { matchRound, plannedDay } from "../../../lib/match-schedule"
import { dayMonth, dayMonthInZone } from "../../../lib/match-time"
import { participantPath } from "../../../lib/participant-model"
import { sceneLineup, type SceneLineup, type SceneRow } from "../../../lib/scene-model"
import { shortCompetitionName } from "../../../lib/season-name"
import { LANE_NAMES } from "../../../lib/tournament-model"
import { useNow } from "../../../lib/use-now"
import "./scene-team.css"

/**
 * A team that plays now on a card: its logo, its name and where it stands, then its five starters lane by lane, who
 * sits on the bench and who coaches it. A phone keeps the starters and the first coach. `follow` is the button of a
 * reader who can follow it.
 */
export function SceneTeamCard({
  row,
  short,
  named,
  land,
  follow,
}: {
  row: SceneRow
  /** Its short name, told apart from the others of its list. */
  short: string
  /** The heading over the card names the competition the team is in, so the card leaves it out. */
  named: boolean
  /** Its part of its country, the way to it on the map. */
  land?: ReactNode
  follow?: ReactNode
}) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const { team } = row
  const { lanes, others } = sceneLineup(team.players)
  const coaches = team.staff.filter(({ role }) => role === "COACH")
  return (
    <li className="st-card">
      <header className="st-head">
        <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.shortName || team.name} />
        <div>
          <h3>
            <GoLink to={participantPath({ kind: "TEAM", id: team.id })} plain>
              <ShortTeamName name={team.name} short={short} />
            </GoLink>
          </h3>
          <div className="st-line">
            <DivisionMark division={team.division} />
            <Standing row={row} named={named} />
          </div>
        </div>
        {land}
        {follow}
      </header>
      {lanes.length > 0 && <SceneLanes lanes={lanes} coaches={compact ? coaches : []} tight={compact} />}
      {(others.length > 0 || coaches.length > 0) && (!compact || !lanes.length) && (
        <footer className="st-foot">
          <p>
            {others.length > 0 && (
              <>
                {lanes.length ? text("Dự bị", "Bench") : text("Đội hình", "Roster")}{" "}
                <Names people={others} kind="PLAYER" />
              </>
            )}
          </p>
          {coaches.length > 0 && (
            <p>
              {text("HLV", "Coach")} <Names people={coaches} kind="PERSON" />
            </p>
          )}
        </footer>
      )}
    </li>
  )
}

/** The starters of a team, each under the mark of their lane, and the first of `coaches` after them. */
export function SceneLanes({
  lanes,
  coaches,
  tight,
}: {
  lanes: SceneLineup["lanes"]
  coaches: readonly SceneCoach[]
  /** In two rows of three, for a phone or a narrow card. */
  tight: boolean
}) {
  const { text } = useStreamLocale()
  return (
    <ul className="st-lanes" data-tight={tight || undefined}>
      {lanes.map(({ lane, players }) => (
        <li key={lane}>
          <HeroLaneIcon lane={lane} aria-hidden />
          <span className="sr-only">{text(LANE_NAMES[lane][0], LANE_NAMES[lane][1])}: </span>
          {players.length ? <Names people={players} kind="PLAYER" /> : <span aria-hidden="true">–</span>}
        </li>
      ))}
      {coaches.length > 0 && (
        <li>
          <small>{text("HLV", "Coach")}</small>
          <Names people={coaches.slice(0, 1)} kind="PERSON" />
        </li>
      )}
    </ul>
  )
}

/** Names in a line, each the way to its own page. */
export function Names({ people, kind }: { people: readonly (SceneMember | SceneCoach)[]; kind: "PLAYER" | "PERSON" }) {
  return (
    <span className="st-names">
      {people.map(({ id, name }, index) => (
        <span key={id}>
          <Link to={participantPath({ kind, id })}>{name}</Link>
          {index < people.length - 1 && ", "}
        </span>
      ))}
    </span>
  )
}

/**
 * Where a team stands on one line: the round and the day it plays next, which open that match; where a competition put
 * it out; or the last it entered and the place it took there.
 */
function Standing({ row, named }: { row: SceneRow; named: boolean }) {
  const { text, languageTag, eventName } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const now = useNow()
  const { view, state, next, end, place } = row
  if (!view) return null
  const name = eventName(shortCompetitionName(view))
  if (state === "out" && end) {
    const words = teamEndWords(end, false, text, languageTag)
    return <p className="st-standing">{named ? words : `${words}, ${name}`}</p>
  }
  if (state === "playing") {
    if (!next) return <p className="st-standing">{text(`Dự ${name}`, `In ${name}`)}</p>
    const at = Date.parse(next.match.scheduledAt || "")
    const day = plannedDay(next)
    const when = matchUnderway(next, now)
      ? text("đang đấu", "on now")
      : Number.isNaN(at)
        ? day && dayMonth(day, languageTag)
        : dayMonthInZone(at, timeZone, languageTag)
    return (
      <p className="st-standing" data-next="">
        <GoLink to={competitionMatchHref(view.id, next.match.key)} plain>
          {[matchRound(next, languageTag) ?? name, when].filter(Boolean).join(", ")}
        </GoLink>
      </p>
    )
  }
  const champion = place === "1" && view.content.tournament.competitionType !== "QUALIFIER"
  return (
    <p className="st-standing">
      <GoLink to={`/competitions/${view.id}`} plain>
        {champion
          ? text(`Vô địch ${name}`, `Champion of ${name}`)
          : place === "2"
            ? text(`Á quân ${name}`, `Runner-up of ${name}`)
            : place
              ? text(`Hạng ${place} ${name}`, `Place ${place}, ${name}`)
              : name}
      </GoLink>
    </p>
  )
}
