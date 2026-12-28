import { useState } from "react"
import { Link } from "react-router"
import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import { eventSpan } from "@aov/community-contracts/event-dates"
import { otherGameEventsFrom } from "@aov/community-contracts/other-games"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@aov/ui/components/hover-card"
import { MetaFacts } from "@aov/ui/components/meta-facts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { eventMarkOf } from "@aov/ui/lib/circuit-marks"
import { countryReferenceFlag } from "@aov/ui/lib/country-references"
import { calendarDaysBetween, currentTimeZone, dayKeyInZone } from "@aov/ui/lib/time-zone"
import { CircuitMarkTile } from "@/components/circuit-mark-tile"
import { ToolSheet } from "@/components/tool-sheet"
import { eventDays, regionName } from "@/features/esports/model/labels"
import { tournamentPath } from "@/features/esports/pages/esports-shell"
import { RegistryLogo } from "../components/registry-logo"
import { DIVISION_WORDS } from "../components/tournament-metadata"
import type { TournamentRowActions } from "../components/tournament-row-menu"
import { comingMonths, shortStart, type OtherEntry } from "../model/coming-months"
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
 * The tournaments of another game in the same roadmap stand last in their month, with the tag of their game.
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
  const [shown, setShown] = useState<HubEvent | OtherEntry | null>(null)
  const months = comingMonths(entries, otherGameEventsFrom(dayKeyInZone(new Date(), currentTimeZone())))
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
    <section className="cmg" aria-label="Giải sắp tới">
      {months.map(({ month, entries }, index) => (
        <section key={month}>
          <h2 className="type-label">
            {monthName(month, months[index - 1]?.month)}
            {index === 0 && month && <span>{timeUntil(month)}</span>}
          </h2>
          <ul>
            {entries.flatMap((entry) => {
              if ("game" in entry)
                return (
                  <li key={entry.id}>
                    {compact ? (
                      <button type="button" className="cmg-event type-body" onClick={() => setShown(entry)}>
                        <OtherLine entry={entry} />
                      </button>
                    ) : (
                      <OtherEvent entry={entry} />
                    )}
                  </li>
                )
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
        <ToolSheet
          title={("game" in shown ? shown : shown.entry).content.name}
          open
          fitContent
          onClose={() => setShown(null)}
        >
          {"game" in shown ? <OtherFacts entry={shown} /> : <SeasonGlance event={shown} actions={actions} opens />}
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

/** A tournament of another game has no page to open: its card is all there is, so a press shows it too. */
function OtherEvent({ entry }: { entry: OtherEntry }) {
  const { open, setOpen } = useGlanceOpen()
  return (
    <HoverCard open={open} onOpenChange={setOpen} openDelay={250} closeDelay={120}>
      <HoverCardTrigger asChild>
        <button type="button" className="cmg-event type-body" onClick={() => setOpen(true)}>
          <OtherLine entry={entry} />
        </button>
      </HoverCardTrigger>
      <HoverCardContent className="smx-glance" collisionPadding={12}>
        <p className="type-section-title">{entry.content.name}</p>
        <OtherFacts entry={entry} />
      </HoverCardContent>
    </HoverCard>
  )
}

function OtherLine({ entry: { game, content } }: { entry: OtherEntry }) {
  return (
    <>
      <CircuitMarkTile mark={eventMarkOf(null, content.code) ?? game.mark} className="cmg-mark" />
      <span className="cmg-name">{shortName(content.name, undefined)}</span>
      <span className="cmg-game type-meta">{game.short}</span>
    </>
  )
}

function OtherFacts({ entry: { game, content } }: { entry: OtherEntry }) {
  return (
    <MetaFacts
      className="type-body"
      facts={[
        { value: `Giải của ${game.name}` },
        { value: eventDays(content) },
        content.division && { value: `Giải ${DIVISION_WORDS[content.division]}` },
        { value: "Chưa có trang" },
      ]}
    />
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
