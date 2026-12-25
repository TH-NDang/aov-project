import type { ReactNode } from "react"
import type {
  CompetitionBerth,
  CompetitionView,
  QualificationCompetition,
  QualificationOnward,
} from "@aov/community-contracts"
import { entrantSource, lastPlace, onwardFromPlace, onwardOfTeam, placeOrdinals } from "@aov/community-contracts"
import { placeSpan } from "@aov/community-contracts/prize-lines"
import { CircuitCompetitionName } from "../../../components/competition-name"
import { GoLink } from "../../../components/go-link"
import { RegionMark } from "../../../components/region-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { circuitShortName } from "../../../lib/season-name"
import { Section } from "./section"
import { Tip } from "../../../components/stream-tip"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { TeamTag } from "./team-tag"
import "./qualification-links.css"

/**
 * A competition a link names, by its two lengths; readers open it only once it is published. `short` keeps the short
 * name on a wide screen too, in the narrow column of a table; the whole name then shows when pointed at.
 */
export function QualificationName({
  competition,
  short = false,
  tagged = false,
}: {
  competition: QualificationCompetition
  short?: boolean
  /** Where the name stands on a line of its own, with the tag of its circuit. */
  tagged?: boolean
}) {
  const { id, name, circuit, published } = competition
  const { eventName } = useStreamLocale()
  const brief = eventName(circuitShortName(name, circuit))
  const shown = short ? brief : <CircuitCompetitionName name={name} circuit={circuit} bare={!tagged} />
  return (
    <Tip label={short && brief === name ? undefined : name} cut={!short || !published}>
      {published ? <GoLink to={`/competitions/${id}`}>{shown}</GoLink> : <span>{shown}</span>}
    </Tip>
  )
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
      <PlaceWords place={entrant.source.place} placeTo={entrant.source.placeTo} of={source.name} />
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
            <QualificationName competition={competition} />
          </span>
        ))}
      </span>
    </p>
  )
}

/** A range of places in words: the word for place and the numbers in Vietnamese, ordinals ("1st–4th") in English. */
function usePlaceWords() {
  const { text } = useStreamLocale()
  return (place: number, placeTo?: number | null) => {
    const range = placeTo && placeTo !== place ? `${place}–${placeTo}` : `${place}`
    return text(`Hạng ${range}`, `${placeOrdinals(place, placeTo)}`)
  }
}

/** One team a berth took, with the place that earned it. */
type RouteSeat = { teamId: string; place: number; placeTo?: number | null }

/**
 * One way in or out of the competition: where it starts, an arrow, where it leads, and under it every team that took
 * it, best place first, each with its own place; the places still to fill stand after them.
 */
function Route({
  from,
  to,
  view,
  seats,
  of,
  open,
}: {
  from: ReactNode
  to?: ReactNode
  view: CompetitionView
  seats: RouteSeat[]
  /** The competition the places of the teams are of, to say so when one is pointed at. */
  of: string
  open: number
}) {
  const { text } = useStreamLocale()
  const words = usePlaceWords()
  const sorted = [...seats].sort((a, b) => a.place - b.place)
  return (
    <li className="tn-route">
      <p className="tn-route-way">
        {from}
        {to && (
          <>
            <StreamIcon name="arrow" size={14} />
            {to}
          </>
        )}
      </p>
      {(sorted.length > 0 || open > 0) && (
        <ol className="tn-route-teams">
          {sorted.map((seat) => (
            <li key={seat.teamId}>
              <Tip
                label={text(
                  `${words(seat.place, seat.placeTo)} ở ${of}`,
                  `${words(seat.place, seat.placeTo)} at ${of}`,
                )}
              >
                <span className="tn-route-place">
                  {seat.placeTo && seat.placeTo !== seat.place ? `${seat.place}–${seat.placeTo}` : seat.place}
                </span>
              </Tip>
              <TeamTag view={view} id={seat.teamId} full />
            </li>
          ))}
          {open > 0 && (
            <li className="tn-route-open">
              {text(`Còn ${open} suất`, `${open} ${open === 1 ? "berth" : "berths"} left`)}
            </li>
          )}
        </ol>
      )}
    </li>
  )
}

/** A competition at one end of a way: the mark of its circuit, the flag of its region, and its name. */
function RouteEnd({ competition, stage }: { competition: QualificationCompetition; stage?: string | null }) {
  const circuit = competition.circuit
  return (
    <span className="tn-route-end">
      {circuit && <StreamImage src={circuit.logoUrl} logo mark={circuitMarkOf(circuit.code)} name={circuit.name} />}
      {circuit?.region && <RegionMark code={circuit.region} size={16} />}
      <strong>
        <QualificationName competition={competition} tagged />
      </strong>
      {stage && <small>{stage}</small>}
    </span>
  )
}

/**
 * A place or a range of places in words (ordinals such as "3rd" and "5th–6th" in English), which says in full, when
 * pointed at, which places of which competition they are.
 */
export function PlaceWords({
  place,
  placeTo,
  of,
  className,
}: {
  place: number
  placeTo?: number | null
  of?: string
  className?: string
}) {
  const { text } = useStreamLocale()
  const words = usePlaceWords()
  const range =
    placeTo && placeTo !== place
      ? text(`Hạng ${place} đến hạng ${placeTo}`, `Places ${place} to ${placeTo}`)
      : text(`Hạng ${place}`, `Place ${place}`)
  return (
    <Tip label={of ? text(`${range} ở ${of}`, `${range} of ${of}`) : range}>
      <span className={className}>{words(place, placeTo)}</span>
    </Tip>
  )
}

/** The places a way takes, as a chip. */
function RoutePlaces({ place, placeTo, of }: { place: number; placeTo: number; of: string }) {
  return <PlaceWords place={place} placeTo={placeTo} of={of} className="tn-route-places" />
}

/**
 * Each berth of the later competitions as a way of its own, the best places first; a competition that took teams
 * without a berth for them stands as one way, after the others.
 */
function onwardRoutes(onward: QualificationOnward[]) {
  const routes = onward.flatMap((line) =>
    (line.berths.length ? line.berths : [null]).map((berth, index) => ({ line, berth, index })),
  )
  const first = ({ line, berth }: (typeof routes)[number]) =>
    berth?.place ?? Math.min(Infinity, ...line.teams.map((seat) => seat.place))
  return routes.sort((a, b) => first(a) - first(b))
}

/**
 * How places tie this competition to others (ADR-051), one way per row: the places of an earlier competition that
 * fill its berths, and the places of its own that send teams on to a later one, each with the teams that took it.
 * The two kinds are headed apart only where both are there. Absent when neither is recorded.
 */
export function QualificationSection({ view }: { view: CompetitionView }) {
  const { text, eventName } = useStreamLocale()
  const { plan, tournament } = view.content
  const links = view.qualification
  const berths = plan.berths ?? []
  const onward = links?.onward ?? []
  if (!berths.length && !onward.length) return null
  const stageName = (code?: string | null) => plan.stages.find((stage) => stage.code === code)?.name
  // Where every berth starts in the same stage, saying it on each way tells nothing.
  const oneStage = new Set(berths.map((berth) => berth.stageCode ?? "")).size === 1
  const cameThrough = (berth: CompetitionBerth) =>
    plan.entrants.filter(
      (entry) =>
        entry.status !== "WITHDRAWN" &&
        entry.source?.tournamentId === berth.tournamentId &&
        entry.source.place >= berth.place &&
        entry.source.place <= lastPlace(berth),
    )
  const both = berths.length > 0 && onward.length > 0
  const incoming = berths.length > 0 && (
    <ul className="tn-routes">
      {berths.map((berth, index) => {
        const source = links?.sources[berth.tournamentId]
        const of = source?.name ?? text("giải khác", "another event")
        const came = cameThrough(berth)
        const stage = berth.label || (oneStage ? null : stageName(berth.stageCode))
        return (
          <Route
            key={index}
            view={view}
            from={
              <>
                {source ? <RouteEnd competition={source} /> : <span>{text("Giải khác", "Another event")}</span>}
                <RoutePlaces place={berth.place} placeTo={lastPlace(berth)} of={of} />
              </>
            }
            to={stage && <span className="tn-route-stage">{stage}</span>}
            seats={came.map((entry) => ({
              teamId: entry.teamId,
              place: entry.source?.place ?? berth.place,
              placeTo: entry.source?.placeTo,
            }))}
            of={of}
            open={Math.max(0, lastPlace(berth) - berth.place + 1 - came.length)}
          />
        )
      })}
    </ul>
  )
  const outgoing = onward.length > 0 && (
    <ul className="tn-routes">
      {onwardRoutes(onward).map(({ line, berth, index }) => {
        const seats = berth
          ? line.teams.filter((seat) => seat.place >= berth.place && seat.place <= lastPlace(berth))
          : line.teams
        const [first, last] = berth
          ? [berth.place, lastPlace(berth)]
          : [Math.min(...seats.map((seat) => seat.place)), Math.max(...seats.map((seat) => seat.place))]
        return (
          <Route
            key={`${line.competition.id}:${index}`}
            view={view}
            from={<RoutePlaces place={first} placeTo={last} of={eventName(tournament.name)} />}
            to={
              <RouteEnd
                competition={line.competition}
                stage={berth && (berth.label || (berth.stageCode && line.stages[berth.stageCode]))}
              />
            }
            seats={seats}
            of={eventName(tournament.name)}
            open={berth ? Math.max(0, lastPlace(berth) - berth.place + 1 - seats.length) : 0}
          />
        )
      })}
    </ul>
  )
  return (
    <Section title={text("Suất dự giải", "Qualification")} toc={text("Suất dự giải", "Qualification")}>
      <div className="tn-quals">
        {both ? (
          <>
            <div>
              <h3>{text("Vào giải", "In")}</h3>
              {incoming}
            </div>
            <div>
              <h3>{text("Đi tiếp", "On to")}</h3>
              {outgoing}
            </div>
          </>
        ) : (
          incoming || outgoing
        )}
      </div>
    </Section>
  )
}
