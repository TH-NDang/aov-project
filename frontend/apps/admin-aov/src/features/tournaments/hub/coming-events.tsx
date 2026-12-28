import { useState, type CSSProperties } from "react"
import { Link } from "react-router"
import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import { eventSpan } from "@aov/community-contracts/event-dates"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { countryReferenceFlag } from "@aov/ui/lib/country-references"
import { calendarDaysBetween, currentTimeZone } from "@aov/ui/lib/time-zone"
import { CircuitMarkTile } from "@/components/circuit-mark-tile"
import { ToolSheet } from "@/components/tool-sheet"
import { regionName } from "@/features/esports/model/labels"
import { tournamentPath } from "@/features/esports/pages/esports-shell"
import { RegistryLogo } from "../components/registry-logo"
import type { TournamentRowActions } from "../components/tournament-row-menu"
import { comingMonths, shortStart } from "../model/coming-months"
import type { CircuitRef } from "../model/season-matrix"
import { shortPartLabel } from "../model/tournament-parts"
import { isAhead } from "../model/tournament-status"
import { SeasonGlance, useGlanceOpen } from "./season-glance"
import type { HubEvent } from "./use-tournament-hub"
import "./coming-events.css"

type Entry = DocumentView<TournamentContent>

/** A circuit's name longer than this gives way to its short name. */
const LONG_NAME = 26

/**
 * The tournaments still to come, a column for each month in which some begin. A line names the circuit, since the month
 * already tells the season; the card of a season tells the rest, to a pointer resting on it or to a press on a phone.
 */
export function ComingEvents({
  entries,
  about,
  circuits,
  actions,
}: {
  entries: readonly Entry[]
  about: (entry: Entry) => HubEvent
  circuits: ReadonlyMap<string, CircuitRef>
  actions?: TournamentRowActions
}) {
  const compact = usePageLayout() === "compact"
  const [shown, setShown] = useState<HubEvent | null>(null)
  const months = comingMonths(entries)
  if (!months.length) return null

  const line = (event: HubEvent, name: string) => (
    <li key={event.entry.id}>
      {compact ? (
        <button type="button" className="cmg-event type-body" onClick={() => setShown(event)}>
          <Line event={event} name={name} />
        </button>
      ) : (
        <ComingEvent event={event} name={name} actions={actions} />
      )}
    </li>
  )
  return (
    <section className="cmg" aria-label="Giải sắp tới" style={{ "--months": months.length } as CSSProperties}>
      {months.map(({ month, entries }, index) => (
        <section key={month}>
          <h2 className="type-label">
            {monthName(month, months[index - 1]?.month)}
            {index === 0 && month && <span>{timeUntil(month)}</span>}
          </h2>
          <ul>
            {entries.flatMap((entry) => {
              const event = about(entry)
              const name = shortName(entry.content.name, circuits.get(entry.id))
              const parts = event.parts.filter((part) => isAhead(part.entry.content.status))
              return [
                line(event, name),
                ...parts.map((part) =>
                  line(part, `${name} ${shortPartLabel(part.entry.content.name, entry.content.name)}`),
                ),
              ]
            })}
          </ul>
        </section>
      ))}
      {shown && (
        <ToolSheet title={shown.entry.content.name} open fitContent onClose={() => setShown(null)}>
          <SeasonGlance event={shown} actions={actions} opens />
        </ToolSheet>
      )}
    </section>
  )
}

function ComingEvent({ event, name, actions }: { event: HubEvent; name: string; actions?: TournamentRowActions }) {
  const { open, setOpen, setMenu } = useGlanceOpen()
  const { id, content } = event.entry
  return (
    <HoverCard open={open} onOpenChange={setOpen} openDelay={250} closeDelay={120}>
      <HoverCardTrigger asChild>
        <Link to={tournamentPath(id)} className="cmg-event type-body" aria-label={content.name}>
          <Line event={event} name={name} />
        </Link>
      </HoverCardTrigger>
      <HoverCardContent className="smx-glance" collisionPadding={12}>
        <p className="type-section-title">{content.name}</p>
        <SeasonGlance event={event} actions={actions} onMenu={setMenu} />
      </HoverCardContent>
    </HoverCard>
  )
}

function Line({ event, name }: { event: HubEvent; name: string }) {
  const { content } = event.entry
  const flag = content.region ? countryReferenceFlag(content.region) : undefined
  return (
    <>
      {event.mark ? (
        <CircuitMarkTile mark={event.mark} className="cmg-mark" />
      ) : (
        <RegistryLogo url={content.logoUrl} darkUrl={content.logoDarkUrl} name={content.name} />
      )}
      <span className="cmg-name">{name}</span>
      {flag && <img src={flag} alt={regionName(content.region)} title={regionName(content.region)} />}
      {eventSpan(content)?.exact && <span className="cmg-day type-meta">{shortStart(content)}</span>}
    </>
  )
}

/** What a line calls a tournament: its circuit, or its own name without the year. */
function shortName(name: string, circuit: CircuitRef | undefined) {
  if (!circuit) return name.replace(/\s+20\d\d$/, "")
  return circuit.name.length > LONG_NAME ? circuit.shortName || circuit.name : circuit.name
}

/** A month in words, with its year where that is another than the year of the month before it, or than this year. */
function monthName(month: string | null, before: string | null | undefined) {
  if (!month) return "Chưa rõ tháng"
  const year = month.slice(0, 4)
  const known = before?.slice(0, 4) ?? String(new Date().getFullYear())
  return `Tháng ${Number(month.slice(5))}${year === known ? "" : `/${year}`}`
}

/** How far off a month is, in the unit a person would say; empty once it is here. */
function timeUntil(month: string) {
  const days = calendarDaysBetween(new Date(), `${month}-01`, currentTimeZone())
  if (days <= 0) return ""
  if (days < 14) return `còn ${days} ngày`
  return days < 70 ? `còn ${Math.round(days / 7)} tuần` : `còn ${Math.round(days / 30)} tháng`
}
