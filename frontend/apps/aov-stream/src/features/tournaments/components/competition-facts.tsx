import { Fragment, type ReactNode } from "react"
import type { CompetitionView } from "@aov/community-contracts"
import { LocalTime } from "@aov/ui/components/local-time"
import { isValidTimeZone, timeZoneLabel, useUserTimeZone, utcOffsetLabel } from "@aov/ui/lib/time-zone"
import { GoLink } from "../../../components/go-link"
import { RegionMark } from "../../../components/region-mark"
import { useStreamLocale } from "../../../components/stream-locale"
import { codeName, COMPETITION_TYPE_NAMES, VENUE_MODE_NAMES } from "../../../lib/competition-model"
import { dayMoment } from "../../../lib/match-days"
import { dayMonth } from "../../../lib/match-time"
import { useNow } from "../../../lib/use-now"
import { stageName } from "../../../lib/match-labels"
import { CompetitionLinks } from "./competition-links"
import { CompetitionCorrections } from "./source-corrections"
import "./competition-facts.css"

type Venue = CompetitionView["content"]["plan"]["venues"][number]

/**
 * Who runs a competition, how and where it is played, where its facts come from and what those pages get wrong. The
 * circuit it is a season of and its prize pool stand in the head of the page, so they are not said again here. `wide`
 * sets the facts beside the links, where the card has the width of the page to itself.
 */
export function CompetitionFacts({ view, wide = false }: { view: CompetitionView; wide?: boolean }) {
  const { text, languageTag } = useStreamLocale()
  const reader = useUserTimeZone()
  const now = useNow()
  const { tournament, plan, organizer } = view.content
  const venues = plan.venues.filter((venue) => venue.name || venue.city)
  // Places in one city are listed under it once, in the order the first of them comes.
  const cities: {
    key: string
    country: string | null | undefined
    city: string | null | undefined
    places: Venue[]
  }[] = []
  // A place that names no country is in the one the event is played in, where that is a country.
  const home = tournament.region && /^[A-Z]{2}$/.test(tournament.region) ? tournament.region : null
  venues.forEach((venue, index) => {
    const country = venue.country || home
    const key = venue.city ? `${country ?? ""}:${venue.city}` : `${index}`
    const known = cities.find((item) => item.key === key)
    if (known) known.places.push(venue)
    else cities.push({ key, country, city: venue.city, places: [venue] })
  })
  // Every time on the page is shown in the reader's zone; the schedule's own is worth a line only where it differs. Clocks
  // that change with the season may agree on one day and not another, so both are read now while the event is played,
  // at noon of its first day before it starts, and at noon of its last once it is over.
  const first = tournament.startsOn && plan.timezone ? dayMoment(tournament.startsOn, plan.timezone) : Number.NaN
  const last = tournament.endsOn && plan.timezone ? dayMoment(tournament.endsOn, plan.timezone) : first
  const on = Number.isNaN(first) ? now : Math.min(Math.max(now, first), Number.isNaN(last) ? first : last)
  const scheduleZone =
    plan.timezone &&
    (!isValidTimeZone(plan.timezone) || utcOffsetLabel(plan.timezone, on) !== utcOffsetLabel(reader, on)) &&
    timeZoneLabel(plan.timezone, on, languageTag)
  const stageOf = (code: string) => plan.stages.find((stage) => stage.code === code)?.name
  const rows: [string, ReactNode][] = [
    [
      text("Kênh phát sóng", "Broadcast channel"),
      organizer ? (
        <GoLink className="cp-organizer" to={`/pages/${organizer.code}`}>
          {organizer.logoUrl && <img src={organizer.logoUrl} alt="" />}
          {organizer.name}
        </GoLink>
      ) : (
        plan.organizer
      ),
    ],
    [
      text("Hình thức", "Format"),
      [
        codeName(COMPETITION_TYPE_NAMES, tournament.competitionType, text),
        codeName(VENUE_MODE_NAMES, tournament.venueMode, text)?.toLocaleLowerCase(languageTag),
      ]
        .filter(Boolean)
        .join(", "),
    ],
    [
      text("Địa điểm", "Venue"),
      venues.length > 0 && (
        <ul className="tn-venues">
          {cities.map(({ key, country, city, places }) => {
            const days = (venue: Venue) => {
              const start = venue.startsOn && dayMonth(venue.startsOn, languageTag)
              const end = venue.endsOn && dayMonth(venue.endsOn, languageTag)
              return start && end && start !== end ? `${start} – ${end}` : start || end
            }
            // What is played at a place: its own name under the city, and the part of the event where there are several.
            const under = (venue: Venue) => {
              const stage = venues.length > 1 && venue.stageCode ? stageOf(venue.stageCode) : null
              return [city ? venue.name : null, stage && stageName(stage)].filter(Boolean).join(", ")
            }
            // The city leads once; each place in it goes under it, with its own days where there are several.
            const alone = places.length === 1 ? places[0]! : null
            const own = alone && days(alone)
            return (
              <li key={key} data-flag={country ? "" : undefined}>
                <RegionMark code={country} />
                <strong>{city || alone?.name}</strong>
                {own && <span className="tn-venue-days">{own}</span>}
                {places.map((venue, index) => {
                  const line = under(venue)
                  const when = !alone && days(venue)
                  return (
                    (line || when) && (
                      <Fragment key={index}>
                        <small>{line}</small>
                        {when && <span className="tn-venue-days">{when}</span>}
                      </Fragment>
                    )
                  )
                })}
              </li>
            )
          })}
        </ul>
      ),
    ],
    [text("Múi giờ của lịch", "Schedule time zone"), scheduleZone],
  ]
  const links = [
    ...(tournament.links ?? []),
    ...(plan.sourceUrl && !(tournament.links ?? []).some((link) => link.url === plan.sourceUrl)
      ? [{ label: text("Nguồn kiểm chứng", "Verification source"), url: plan.sourceUrl }]
      : []),
  ]
  return (
    <section
      className="tn-side-card tn-facts-card"
      data-wide={wide || undefined}
      data-toc={text("Thông tin", "Information")}
    >
      <h2>{text("Thông tin", "Information")}</h2>
      <dl className="tn-facts">
        {rows.map(([label, value]) =>
          value ? (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ) : null,
        )}
      </dl>
      <div>
        <CompetitionLinks links={links} />
        <CompetitionCorrections view={view} />
        <p className="cp-meta">
          {text("Cập nhật:", "Updated:")} <LocalTime value={view.publishedAt} locale={languageTag} />
        </p>
      </div>
    </section>
  )
}
