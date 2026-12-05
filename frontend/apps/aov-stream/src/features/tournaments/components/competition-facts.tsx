import type { ReactNode } from "react"
import type { CompetitionView } from "@aov/community-contracts"
import { LocalPrizeText } from "@aov/ui/components/local-money"
import { LocalTime } from "@aov/ui/components/local-time"
import { isValidTimeZone, timeZoneLabel, useUserTimeZone, utcOffsetLabel } from "@aov/ui/lib/time-zone"
import { GoLink } from "../../../components/go-link"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { codeName, COMPETITION_TYPE_NAMES, VENUE_MODE_NAMES } from "../../../lib/competition-model"
import { dayMoment } from "../../../lib/match-days"
import { useNow } from "../../../lib/use-now"
import { stageName } from "../../../lib/match-labels"
import { RegionCircuit } from "./region-circuit"

/**
 * The circuit a competition is a season of, who runs it, what it is worth, where it is played, and where its facts
 * come from. The circuit reads as its name with its short name after it; pointing at it says more, pressing it opens its
 * page. `wide` sets the facts side by side, where the card has a page's main column.
 */
export function CompetitionFacts({ view, wide = false }: { view: CompetitionView; wide?: boolean }) {
  const { text, languageTag } = useStreamLocale()
  const reader = useUserTimeZone()
  const now = useNow()
  const { tournament, plan, organizer, circuit } = view.content
  const circuitName =
    circuit &&
    (circuit.shortName && circuit.shortName !== circuit.name ? `${circuit.name} (${circuit.shortName})` : circuit.name)
  const venues = plan.venues.filter((venue) => venue.name || venue.city)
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
      text("Hệ thống giải", "Circuit"),
      circuit &&
        (circuit.published ? (
          <RegionCircuit
            view={view}
            circuit={{
              id: circuit.id,
              kind: "CIRCUIT",
              name: circuit.name,
              path: `/pages/${circuit.code}`,
              shortName: circuit.shortName ?? undefined,
            }}
            label={circuitName!}
            small
          />
        ) : (
          circuitName
        )),
    ],
    [
      text("Đơn vị tổ chức", "Organizer"),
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
      text("Quỹ giải thưởng", "Prize pool"),
      // The prize board above says it already where the organizer's lines are written out.
      plan.prizePool && !(plan.prizes ?? []).length && (
        <LocalPrizeText
          text={plan.prizePool}
          currency={plan.currency}
          on={tournament.endsOn ?? tournament.startsOn}
          locale={languageTag}
        />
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
      venues.length > 0 &&
        venues.map((venue, index) => {
          const stage = venues.length > 1 && venue.stageCode ? stageOf(venue.stageCode) : null
          return (
            <div key={index}>
              {[venue.name, venue.city].filter(Boolean).join(", ")}
              {stage && ` (${stageName(stage)})`}
            </div>
          )
        }),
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
    <section className="tn-side-card" data-toc={text("Thông tin", "Information")}>
      <h2>{text("Thông tin", "Information")}</h2>
      <dl className="tn-facts" data-variant={wide ? "wide" : undefined}>
        {rows.map(([label, value]) =>
          value ? (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ) : null,
        )}
      </dl>
      {links.length > 0 && (
        <ul className="tn-links">
          {links.map((link) => (
            <li key={link.url}>
              <a href={link.url} target="_blank" rel="noreferrer noopener">
                {link.label}
                <StreamIcon name="external" size={13} />
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="cp-meta">
        {text("Cập nhật:", "Updated:")} <LocalTime value={view.publishedAt} locale={languageTag} />
      </p>
    </section>
  )
}
