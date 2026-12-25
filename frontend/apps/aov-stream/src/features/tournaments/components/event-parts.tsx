import { useMemo, type ReactNode } from "react"
import { Link, useSearchParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import type { CompetitionView } from "@aov/community-contracts"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { dayRange } from "../../../components/community-ui"
import { CompetitionLogo, StatusBadge } from "../../../components/competition-card"
import { StreamIcon } from "../../../components/stream-icon"
import { TeamName } from "../../../components/team-name"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { competitionChampion } from "../../../lib/champion-model"
import { competitionStatus } from "../../../lib/competition-model"
import { eventParts, mainEventOf, partFeeders, partLabel, type EventParts } from "../../../lib/event-families"
import { shortCompetitionName } from "../../../lib/season-name"
import { eventFamilyQuery } from "../../../lib/tournament-api"
import { PlaceWords } from "./qualification-links"
import { Section } from "./section"
import { Tip } from "../../../components/stream-tip"
import "./event-parts.css"

/** The main event and the parts of the competition being read; null while they load and for an event without parts. */
export function useEventParts(view: CompetitionView | undefined) {
  const family = useQuery({ ...eventFamilyQuery(view ? mainEventOf(view) : ""), enabled: !!view })
  // The same parts from one drawing of the page to the next, so the tabs that take them need not be drawn again.
  return useMemo(() => (view && family.data ? eventParts(view, family.data) : null), [view, family.data])
}

/**
 * The main event and its parts as one row under the head of each of them, the way the source wiki shows them. The one
 * being read is marked; the others open on the same tab.
 */
export function EventPartRow({ view, family }: { view: CompetitionView; family: EventParts }) {
  const { text, eventName } = useStreamLocale()
  const [params] = useSearchParams()
  const tab = params.get("tab")
  const { main, mainId, parts } = family
  const to = (id: string) => `/competitions/${id}${tab ? `?tab=${tab}` : ""}`
  return (
    <nav className="tn-part-row" aria-label={text("Các phần của giải", "Parts of the event")}>
      <span className="tn-part-row-label">
        <StreamIcon name="layers" size={15} />
        {text("Các phần", "Parts")}
      </span>
      <PartPill
        to={main ? to(mainId) : null}
        current={view.id === mainId}
        title={main?.content.tournament.name}
        live={!!main && competitionStatus(main.content) === "ONGOING"}
      >
        {text("Giải chính", "Main event")}
      </PartPill>
      {parts.map((part) => (
        <PartPill
          key={part.id}
          to={to(part.id)}
          current={part.id === view.id}
          title={part.content.tournament.name}
          live={competitionStatus(part.content) === "ONGOING"}
        >
          {eventName(partLabel(part, main))}
        </PartPill>
      ))}
    </nav>
  )
}

function PartPill({
  to,
  current,
  title,
  live,
  children,
}: {
  to: string | null
  current: boolean
  title?: string
  live: boolean
  children: ReactNode
}) {
  // The one being read tells its state in the head already.
  const body = (
    <>
      {live && !current && <i className="tn-part-live" aria-hidden="true" />}
      {children}
    </>
  )
  return to && !current ? (
    <Tip label={title} cut>
      <Link to={to} className="tn-part-pill">
        {body}
      </Link>
    </Tip>
  ) : (
    <Tip label={title} cut>
      <span className="tn-part-pill" aria-current={current ? "page" : undefined}>
        {body}
      </span>
    </Tip>
  )
}

/**
 * The parts of a main event on its overview, the earliest first: when each is, how far it has come and what came of
 * it, the teams it sends on to the event or the team that won it. Only the main event's page shows them.
 */
export function EventPartsSection({ view, family }: { view: CompetitionView; family: EventParts | null }) {
  const { text } = useStreamLocale()
  if (!family || family.mainId !== view.id) return null
  const count = family.parts.length
  return (
    <Section
      title={text("Các phần của giải", "Parts of the event")}
      note={text(`${count} phần`, `${count} ${count === 1 ? "part" : "parts"}`)}
    >
      <ul className="tn-part-cards">
        {family.parts.map((part) => (
          <PartCard key={part.id} part={part} main={view} />
        ))}
      </ul>
    </Section>
  )
}

function PartCard({ part, main }: { part: CompetitionView; main: CompetitionView }) {
  const { text, eventName } = useStreamLocale()
  const { tournament, plan, teams } = part.content
  const status = competitionStatus(part.content)
  const label = eventName(partLabel(part, main))
  const feeders = partFeeders(part, main)
  const berth = main.content.plan.berths?.find((item) => item.tournamentId === part.id)
  const slots = berth ? (berth.placeTo ?? berth.place) - berth.place + 1 : 0
  const won = !feeders.length && status === "FINISHED" ? competitionChampion(part) : null
  const into = eventName(shortCompetitionName(main))
  return (
    <li className="tn-part-card">
      <div className="tn-part-card-head">
        <CompetitionLogo
          name={tournament.name}
          url={tournament.logoUrl}
          darkUrl={tournament.logoDarkUrl}
          circuit={part.content.circuit}
        />
        <div className="tn-part-card-title">
          <div className="tn-part-card-name">
            <h3>
              <Tip label={tournament.name} cut>
                <Link to={`/competitions/${part.id}`}>{label}</Link>
              </Tip>
            </h3>
            <StatusBadge status={status} size="small" />
          </div>
          <MetaFacts
            facts={[
              {
                key: "days",
                icon: <StreamIcon name="calendar" size={13} />,
                value: dayRange(tournament.startsOn, tournament.endsOn, text("Chờ lịch", "To be scheduled")),
              },
              plan.entrants.length > 0 && {
                key: "teams",
                icon: <StreamIcon name="users" size={13} />,
                value: text(
                  `${plan.entrants.length} đội`,
                  `${plan.entrants.length} ${plan.entrants.length === 1 ? "team" : "teams"}`,
                ),
              },
            ]}
          />
        </div>
      </div>
      {feeders.length > 0 ? (
        <div className="tn-part-card-end">
          <span className="tn-part-card-kicker">{text(`Đi tiếp vào ${into}`, `On to ${into}`)}</span>
          <ul className="tn-part-crests">
            {feeders.map(({ teamId, place, placeTo }) => {
              const team = main.content.teams[teamId] ?? teams[teamId]
              const name = team?.name ?? text("Chờ xác định", "To be decided")
              return (
                <li key={teamId}>
                  <StreamImage src={team?.logoUrl} darkSrc={team?.logoDarkUrl} logo name={team?.shortName || name} />
                  <Tip label={name} cut>
                    <b>
                      <TeamName team={team} fallback={name} bare />
                    </b>
                  </Tip>
                  <PlaceWords place={place} placeTo={placeTo} className="tn-part-place" />
                </li>
              )
            })}
          </ul>
        </div>
      ) : slots > 0 ? (
        <div className="tn-part-card-end">
          <span className="tn-part-card-kicker">
            {text(`${slots} suất vào ${into}`, `${slots} ${slots === 1 ? "place" : "places"} in ${into}`)}
          </span>
        </div>
      ) : won ? (
        <div className="tn-part-card-end" data-won="">
          <StreamIcon name="trophy" size={16} />
          <StreamImage
            src={won.winner.logoUrl}
            darkSrc={won.winner.logoDarkUrl}
            logo
            name={won.winner.shortName || won.winner.name}
          />
          <span>
            <b>
              <TeamName team={won.winner} bare />
            </b>{" "}
            {text("vô địch", "won it")}
          </span>
        </div>
      ) : null}
    </li>
  )
}
