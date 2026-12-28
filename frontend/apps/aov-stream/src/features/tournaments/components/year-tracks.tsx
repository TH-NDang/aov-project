import type { CSSProperties } from "react"
import { RegionMark } from "../../../components/region-mark"
import { useStreamLocale } from "../../../components/stream-locale"
import { Tip } from "../../../components/stream-tip"
import { competitionRegionName } from "../../../lib/competition-filters"
import type { YearEvent, YearPlan } from "../../../lib/year-plan"
import { YearBar } from "./year-bar"
import { useYearEventWords, YearEventArt, YearEventLine } from "./year-event"
import "./year-tracks.css"

const MONTHS = Array.from({ length: 12 }, (_, at) => at)

/**
 * An event over its months: how long it lasts, and its name under that. A name longer than the event runs on to the next
 * one of its lane; `free` is how far that is on either side.
 */
function TrackEvent({ event, year, free }: { event: YearEvent; year: number; free: { from: number; until: number } }) {
  const { from, until, room, exact, status } = event
  const { name, line, tip } = useYearEventWords(event, year, { narrow: true })
  // Late in the year the name stands before the end of the event instead.
  const late = room.from < from
  const box = late ? { from: free.from, until } : { from, until: free.until }
  return (
    <li
      style={{ "--from": box.from, "--room": box.until - box.from, "--lasts": until - from } as CSSProperties}
      data-late={late || undefined}
      data-status={status?.toLowerCase()}
    >
      <Tip {...tip}>
        <YearEventLine event={event} className="tn-tracks-event">
          <YearBar months={exact ? undefined : until - from} />
          <span className="tn-track-name">
            <YearEventArt event={event} />
            <span>
              <strong>{name}</strong>
              {line}
            </span>
          </span>
        </YearEventLine>
      </Tip>
    </li>
  )
}

/**
 * The calendar of a year on a computer: the twelve months across, a line per region down, the international events
 * first. Bands of three months show which month an event stands under, without a rule between any two.
 */
export function YearTracks({ plan: { year, lines, today } }: { plan: YearPlan }) {
  const { text, languageTag } = useStreamLocale()
  const month = new Intl.DateTimeFormat(languageTag, { month: "short", timeZone: "UTC" })
  return (
    <div className="tn-tracks-panel">
      <div className="tn-tracks">
        <div className="tn-tracks-months" aria-hidden="true">
          {MONTHS.map((at) => (
            <span key={at} data-now={(today != null && Math.floor(today) === at) || undefined}>
              {month.format(Date.UTC(year, at, 15))}
            </span>
          ))}
        </div>
        <div className="tn-tracks-ground" aria-hidden="true">
          {today != null && <span className="tn-tracks-today" style={{ "--today": today } as CSSProperties} />}
        </div>
        {lines.map(({ region, lanes }) => (
          <section
            key={region ?? "international"}
            className="tn-tracks-line"
            aria-label={region ? competitionRegionName(region, languageTag) : text("Quốc tế", "International")}
          >
            <h3>
              <RegionMark code={region ?? "GLOBAL"} size={18} />
              {region ? competitionRegionName(region, languageTag) : text("Quốc tế", "International")}
            </h3>
            <div>
              {lanes.map((lane) => (
                <ol key={lane[0]!.view.id}>
                  {lane.map((event, at) => (
                    <TrackEvent
                      key={event.view.id}
                      event={event}
                      year={year}
                      free={{ from: lane[at - 1]?.room.until ?? 0, until: lane[at + 1]?.room.from ?? 12 }}
                    />
                  ))}
                </ol>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
