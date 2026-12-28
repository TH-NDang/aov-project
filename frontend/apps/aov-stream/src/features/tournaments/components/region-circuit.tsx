import { useRef, useState, type MouseEvent } from "react"
import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { CompetitionView, ReferenceName } from "@aov/community-contracts"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { circuitMarkOf } from "@aov/ui/lib/circuit-marks"
import { eventDays } from "../../../components/community-ui"
import { ReferenceCard } from "../../../components/reference-card"
import { StreamCircuitMark } from "../../../components/stream-circuit-mark"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { yearOf } from "../../../lib/circuit-rows"
import { competitionStatus, isOver } from "../../../lib/competition-model"
import { competitionPodium } from "../../../lib/podium"
import { pageCodeOfPath } from "../../../lib/reference-model"
import { latestSeason } from "../../../lib/region-circuit"
import { seasonAndYear, shortCompetitionName } from "../../../lib/season-name"
import { circuitCompetitionsQuery } from "../../../lib/tournament-api"
import "../../../components/reference-link.css"
import "./region-circuit.css"
import { CompetitionLogo } from "../../../components/competition-card"
import { Tip } from "../../../components/stream-tip"

/**
 * The newest season of the circuit a region is named after: its days, then a row of tiles, the season's own mark over
 * its year and, once it is over, its first four. Where some of those are at this competition too, they stand out. The
 * card names the circuit just above, so the season is not named in full again. The whole of it opens that season.
 */
function LatestSeason({ view, circuit }: { view: CompetitionView; circuit: ReferenceName }) {
  const { text, eventName } = useStreamLocale()
  const seasons = useQuery(circuitCompetitionsQuery(circuit.id))
  if (seasons.isPending)
    return (
      <div className="tn-circuit-season" aria-busy="true">
        <i className="hub-ref-wait" aria-hidden="true" />
      </div>
    )
  const season = latestSeason(seasons.data ?? [], view.id)
  if (!season) return null
  const { tournament } = season.content
  const status = competitionStatus(season.content)
  const podium = status === "FINISHED" ? competitionPodium(season) : null
  const places = podium ? [{ place: 1, team: podium.champion.winner }, ...podium.places] : []
  const here = new Set(view.content.plan.entrants.map(({ teamId }) => teamId))
  return (
    <Link className="tn-circuit-season" to={`/competitions/${season.id}`}>
      <span className="tn-circuit-season-head">
        <small>
          {status === "ONGOING"
            ? text("Mùa đang diễn ra", "Season under way")
            : isOver(status)
              ? text("Mùa gần nhất", "Latest season")
              : text("Mùa sắp tới", "Next season")}
        </small>
        <time dateTime={tournament.startsOn ?? undefined}>{eventDays(tournament)}</time>
      </span>
      <div className="tn-circuit-tiles">
        <span className="tn-circuit-door">
          <CompetitionLogo content={season.content} />
          <b aria-hidden="true">
            {seasonAndYear(eventName(tournament.name), eventName(circuit.name), yearOf(season))}
            <StreamIcon name="chevronRight" size={12} />
          </b>
          <span className="sr-only">{eventName(shortCompetitionName(season))}</span>
        </span>
        {places.length > 0 && (
          <ol
            className="tn-circuit-podium"
            data-met={places.some(({ team }) => team.id != null && here.has(team.id)) || undefined}
            aria-label={text("Thứ hạng", "Final places")}
          >
            {places.map(({ place, team }) => {
              const name = team.shortName || team.name
              const present = team.id != null && here.has(team.id)
              return (
                <Tip
                  key={place}
                  label={present ? text(`${name} có mặt ở giải này`, `${name} is at this tournament`) : name}
                >
                  <li data-place={place} data-here={present || undefined}>
                    <b className="tn-circuit-place">{place}</b>
                    <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={name} />
                    <em>{name}</em>
                  </li>
                </Tip>
              )
            })}
          </ol>
        )}
      </div>
    </Link>
  )
}

/**
 * The name of a region of entrants that a circuit stands for, such as AOG: its mark and short name, which open the
 * circuit's page. Pointing at it shows what the short name stands for and the circuit's newest season; a finger opens
 * that card with the first tap and the page with the next one.
 */
export function RegionCircuit({
  view,
  circuit,
  label,
  small = false,
}: {
  view: CompetitionView
  circuit: ReferenceName
  label: string
  /** Set in a line of small words, such as the head's line naming the circuit of the season. */
  small?: boolean
}) {
  const [open, setOpen] = useState(false)
  const pointer = useRef("")
  // Whether the card showed when the finger came down; it may open between that and the click.
  const shown = useRef(false)
  const mark = circuitMarkOf(pageCodeOfPath(circuit.path))
  const tapped = (event: MouseEvent) => {
    if (pointer.current !== "touch" || shown.current) return
    event.preventDefault()
    setOpen(true)
  }
  return (
    <HoverCard open={open} onOpenChange={setOpen} openDelay={240} closeDelay={120}>
      <HoverCardTrigger asChild>
        <Link
          className="tn-region-link"
          data-size={small ? "small" : undefined}
          to={circuit.path}
          onPointerDown={(event) => {
            pointer.current = event.pointerType
            shown.current = open
          }}
          onClick={tapped}
        >
          {mark && (
            <span className="tn-region-mark" aria-hidden="true">
              <StreamCircuitMark mark={mark} />
            </span>
          )}
          {label}
          {!label.includes(circuit.name) && <span className="sr-only"> ({circuit.name})</span>}
        </Link>
      </HoverCardTrigger>
      <HoverCardContent align="start" sideOffset={8} collisionPadding={12} className="hub-ref-popup tn-circuit-card">
        <ReferenceCard
          entity={{ id: circuit.id, kind: "circuit", translations: [] }}
          label={circuit.name}
          to={circuit.path}
        />
        <LatestSeason view={view} circuit={circuit} />
      </HoverCardContent>
    </HoverCard>
  )
}
