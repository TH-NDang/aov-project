import type { ReactNode } from "react"
import type {
  CompetitionBerth,
  CompetitionCircuit,
  CompetitionView,
  QualificationCompetition,
  QualificationOnward,
} from "@aov/community-contracts"
import { entrantSource, lastPlace, onwardFromPlace, onwardOfTeam, placeOrdinals } from "@aov/community-contracts"
import { placeSpan } from "@aov/community-contracts/prize-lines"
import { Abbr } from "../../../components/abbr"
import { GoLink } from "../../../components/go-link"
import { RegionMark } from "../../../components/region-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { circuitShortName } from "../../../lib/season-name"
import { Section } from "./section"
import "./qualification-links.css"

/**
 * A competition a link names; readers open it only once it is published. `short` names it by its circuit's short name
 * and the season ("AIC 2026 Wildcard"), `season` by the season alone where the circuit stands beside it; the whole name
 * then shows when pointed at.
 */
export function QualificationName({
  competition,
  form = "full",
}: {
  competition: QualificationCompetition
  form?: "full" | "short" | "season"
}) {
  const name =
    form === "full" ? competition.name : circuitShortName(competition.name, competition.circuit, form === "season")
  const whole = name === competition.name ? undefined : competition.name
  return competition.published ? (
    <GoLink to={`/competitions/${competition.id}`} title={whole}>
      {name}
    </GoLink>
  ) : (
    <span title={whole}>{name}</span>
  )
}

/**
 * A place or a range of places as standings write them ("1st", "5th–6th"), which says in full, when pointed at, which
 * places of which competition they are.
 */
export function PlaceMark({ place, placeTo, of }: { place: number; placeTo?: number | null; of?: string }) {
  const { text } = useStreamLocale()
  const words =
    placeTo && placeTo !== place
      ? text(`Hạng ${place} đến hạng ${placeTo}`, `Places ${place} to ${placeTo}`)
      : text(`Hạng ${place}`, `Place ${place}`)
  const long = of ? text(`${words} ở ${of}`, `${words} of ${of}`) : words
  return <Abbr plain short={placeOrdinals(place, placeTo)} long={long} />
}

/**
 * Where a team earned its entry: its place and the competition, which the line opens. `placeOnly` leaves the
 * competition out where the heading above the team already names it.
 */
export function EntrySourceLine({
  view,
  teamId,
  placeOnly = false,
}: {
  view: CompetitionView
  teamId: string
  placeOnly?: boolean
}) {
  const { text } = useStreamLocale()
  const entrant = view.content.plan.entrants.find((line) => line.teamId === teamId)
  const source = entrant && entrantSource(entrant, view.qualification)
  if (!entrant?.source || !source) return null
  return (
    <span className="tn-came-from">
      <PlaceMark place={entrant.source.place} placeTo={entrant.source.placeTo} of={source.name} />
      {!placeOnly && (
        <>
          {text(" tại ", " at ")}
          <QualificationName competition={source} />
        </>
      )}
    </span>
  )
}

/**
 * Where a team went on from the places of this competition: the later competitions that took it, or, before they
 * named their teams, those whose berths take the place it finished in.
 */
export function TeamOnward({ view, teamId, place }: { view: CompetitionView; teamId: string; place?: string }) {
  const { text } = useStreamLocale()
  const taken = onwardOfTeam(view.qualification, teamId).map(({ onward }) => onward.competition)
  const span = placeSpan(place)
  const berthed = span ? onwardFromPlace(view.qualification, span[0]).map(({ onward }) => onward.competition) : []
  const targets = taken.length ? taken : berthed
  if (!targets.length) return null
  return (
    <p className="tn-went-on">
      <StreamIcon name="arrow" size={12} />
      <span>
        {text("Đi tiếp", "Qualified for")}{" "}
        {targets.map((competition, index) => (
          <span key={competition.id}>
            {index > 0 && ", "}
            <QualificationName competition={competition} form="short" />
          </span>
        ))}
      </span>
    </p>
  )
}

/** One berth as a ticket: the places on its stub, the competition and stage on its face, the teams it took. */
function Ticket({
  places,
  title,
  league,
  stage,
  teams,
  open,
}: {
  /** The places, as a `PlaceMark`. */
  places: ReactNode
  title: ReactNode
  /** The domestic league the places are of, named by its short name beside the flag of its region. */
  league?: CompetitionCircuit | null
  stage?: string | null
  teams: { id: string; name: string; logoUrl?: string | null; logoDarkUrl?: string | null }[]
  /** How many places the berth holds, to say how many are still open. */
  open: number
}) {
  const { text } = useStreamLocale()
  return (
    <li className="tn-ticket">
      <span className="tn-ticket-stub">
        <b>{places}</b>
      </span>
      <span className="tn-ticket-face">
        {league?.region && (
          <span className="tn-ticket-league">
            <RegionMark code={league.region} size={16} />
            {league.shortName || league.name}
          </span>
        )}
        <strong>{title}</strong>
        {stage && <small>{stage}</small>}
        {(teams.length > 0 || open > 0) && (
          <span className="tn-ticket-teams">
            {teams.map((team) => (
              <span key={team.id} title={team.name}>
                <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.name} />
              </span>
            ))}
            {open > 0 && <em>{text(`${open} suất chờ đội`, `${open} ${open === 1 ? "berth" : "berths"} to fill`)}</em>}
          </span>
        )}
      </span>
    </li>
  )
}

/**
 * Each berth of the later competitions as a ticket of its own, the best places first; a competition that took teams
 * without a berth for them stands as one ticket, after the others.
 */
function onwardTickets(onward: QualificationOnward[]) {
  const tickets = onward.flatMap((line) =>
    (line.berths.length ? line.berths : [null]).map((berth, index) => ({ line, berth, index })),
  )
  const first = ({ line, berth }: (typeof tickets)[number]) =>
    berth?.place ?? Math.min(Infinity, ...line.teams.map((seat) => seat.place))
  return tickets.sort((a, b) => first(a) - first(b))
}

/**
 * How places tie this competition to others (ADR-051): the berths it fills from the places of earlier competitions,
 * and the later competitions its own places send teams to, each as a ticket. Absent when neither is recorded.
 */
export function QualificationSection({ view }: { view: CompetitionView }) {
  const { text } = useStreamLocale()
  const { plan, teams, tournament } = view.content
  const links = view.qualification
  const berths = plan.berths ?? []
  const onward = links?.onward ?? []
  if (!berths.length && !onward.length) return null
  const team = (id: string) => ({
    id,
    name: teams[id]?.shortName || teams[id]?.name || "",
    logoUrl: teams[id]?.logoUrl,
    logoDarkUrl: teams[id]?.logoDarkUrl,
  })
  const stageName = (code?: string | null) => plan.stages.find((stage) => stage.code === code)?.name
  // Where every berth starts in the same stage, saying it on each ticket tells nothing.
  const oneStage = new Set(berths.map((berth) => berth.stageCode ?? "")).size === 1
  const cameThrough = (berth: CompetitionBerth) =>
    plan.entrants.filter(
      (entry) =>
        entry.status !== "WITHDRAWN" &&
        entry.source?.tournamentId === berth.tournamentId &&
        entry.source.place >= berth.place &&
        entry.source.place <= lastPlace(berth),
    )
  return (
    <Section title={text("Suất dự giải", "Qualification")} toc={text("Suất dự giải", "Qualification")}>
      <div className="tn-tickets">
        {berths.length > 0 && (
          <div>
            <h3>{text("Vào giải từ", "Teams come from")}</h3>
            <ul>
              {berths.map((berth, index) => {
                const source = links?.sources[berth.tournamentId]
                const came = cameThrough(berth)
                return (
                  <Ticket
                    key={index}
                    places={<PlaceMark place={berth.place} placeTo={berth.placeTo} of={source?.name} />}
                    title={
                      source ? (
                        <QualificationName competition={source} form={source.circuit?.region ? "season" : "short"} />
                      ) : (
                        text("Giải khác", "Another event")
                      )
                    }
                    league={source?.circuit}
                    stage={berth.label || (oneStage ? null : stageName(berth.stageCode))}
                    teams={came.map((entry) => team(entry.teamId))}
                    open={Math.max(0, lastPlace(berth) - berth.place + 1 - came.length)}
                  />
                )
              })}
            </ul>
          </div>
        )}
        {onward.length > 0 && (
          <div>
            <h3>{text("Đi tiếp", "Qualifies to")}</h3>
            <ul>
              {onwardTickets(onward).map(({ line, berth, index }) => {
                const seats = berth
                  ? line.teams.filter((seat) => seat.place >= berth.place && seat.place <= lastPlace(berth))
                  : line.teams
                const [first, last] = berth
                  ? [berth.place, lastPlace(berth)]
                  : [Math.min(...seats.map((seat) => seat.place)), Math.max(...seats.map((seat) => seat.place))]
                return (
                  <Ticket
                    key={`${line.competition.id}:${index}`}
                    places={<PlaceMark place={first} placeTo={last} of={tournament.name} />}
                    title={
                      <QualificationName
                        competition={line.competition}
                        form={line.competition.circuit?.region ? "season" : "short"}
                      />
                    }
                    league={line.competition.circuit}
                    stage={berth && (berth.label || (berth.stageCode && line.stages[berth.stageCode]))}
                    teams={seats.map((seat) => team(seat.teamId))}
                    open={berth ? Math.max(0, lastPlace(berth) - berth.place + 1 - seats.length) : 0}
                  />
                )
              })}
            </ul>
          </div>
        )}
      </div>
    </Section>
  )
}
