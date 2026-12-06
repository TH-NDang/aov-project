import type { ReactNode } from "react"
import { Link } from "react-router"
import { Glanced } from "../../../components/match-glance"
import { LocalTime } from "@aov/ui/components/local-time"
import { formatInZone } from "@aov/ui/lib/time-zone"
import { StreamImage } from "../../../components/stream-image"
import { RoundLabel } from "../../../components/round-label"
import { useStreamLocale } from "../../../components/stream-locale"
import { CompetitionArt } from "../../../components/competition-art"
import { matchUnderway } from "../../../lib/competition-model"
import { competitionMatchHref, matchState, type CompetitionMatch } from "../../../lib/match-model"
import { matchRound, matchSides, type MatchSide } from "../../../lib/match-schedule"
import { dayMonthInZone } from "../../../lib/match-time"
import { unbroken } from "../../../lib/tournament-model"
import { shortCompetitionName } from "../../../lib/season-name"
import "./match-row.css"
import { BestOf } from "../../../components/abbr"

const clockTime: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" }

/** A moment's weekday and date in a zone, short: "T6 04/12", "Fri 12/04". Intl writes T2…CN as narrow weekdays. */
function shortDay(at: string, timeZone: string, locale: string) {
  const weekday = formatInZone(at, timeZone, { weekday: locale.startsWith("vi") ? "narrow" : "short" }, locale)
  return `${weekday} ${dayMonthInZone(Date.parse(at), timeZone, locale)}`
}

/** Full names up to this length fit a row on a wide screen; longer ones keep the short name everywhere. */
const ROW_NAME = 24

/** Where a match stands, in Vietnamese and in English. */
export const matchStateLabels = {
  LIVE: ["Đang diễn ra", "Live"],
  FINISHED: ["Đã kết thúc", "Finished"],
  SCORED: ["Đã có tỷ số", "Score available"],
  UPCOMING: ["Sắp diễn ra", "Upcoming"],
  PENDING: ["Chờ kết quả", "Awaiting result"],
  UNSCHEDULED: ["Chờ lịch", "To be scheduled"],
} as const

/** Where a match stands in one word: on now, done, ahead, or waiting for its result or its date. */
export function matchStatus(entry: CompetitionMatch, now = Date.now()) {
  return matchUnderway(entry, now) ? "LIVE" : matchState(entry, now)
}

/** A name with a longer form for wide screens and a shorter one for narrow screens, when the two differ. */
export function TeamName({ wide, compact }: { wide: string; compact: string }) {
  if (wide === compact) return <>{unbroken(wide)}</>
  return (
    <>
      <span className="tn-name-wide">{unbroken(wide)}</span>
      <span className="tn-name-compact">{unbroken(compact)}</span>
    </>
  )
}

function RowTeam({ team }: { team: MatchSide }) {
  const wide = team.known && team.fullName.length <= ROW_NAME ? team.fullName : team.name
  return (
    <span
      className="tn-fixture-team"
      data-side={team.side}
      data-won={team.won || undefined}
      data-lost={team.lost || undefined}
      data-open={!team.known || undefined}
    >
      {team.known ? (
        <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.name} />
      ) : (
        <span className="tn-fixture-blank" aria-hidden="true" />
      )}
      <strong title={team.fullName}>
        <TeamName wide={wide} compact={team.brief} />
      </strong>
    </span>
  )
}

/** The score of a match between its teams, the winner's number in the accent. */
function RowScore({ a, b }: { a: MatchSide; b: MatchSide }) {
  if (a.score == null || b.score == null)
    return (
      <span className="tn-fixture-score">
        <i>vs</i>
      </span>
    )
  return (
    <span className="tn-fixture-score" data-scored="">
      <b data-won={a.won || undefined}>{a.score}</b>
      <i aria-hidden="true">–</i>
      <b data-won={b.won || undefined}>{b.score}</b>
    </span>
  )
}

/**
 * One match on a line of a schedule: its time, both teams around the score, its round and how many games decide it.
 * The whole row opens the match. `competition` adds the competition's name, for a list that mixes several; `round`
 * replaces what the row says of its round, and a `bare` row has no place for such words.
 */
export function MatchRow({
  entry,
  competition = false,
  round: said,
  bare = false,
  glance = false,
  dated = false,
  longRound = false,
}: {
  entry: CompetitionMatch
  competition?: boolean
  round?: string | null
  bare?: boolean
  /** Shows the match at a glance before its page, where the page offers that; a search's answers go straight. */
  glance?: boolean
  /** Adds the reader's day to the hour, under a day of another zone that the hour does not fall on for the reader. */
  dated?: boolean
  /** Lets a long round, such as a lower bracket final, take a second line rather than be cut, where rows have room. */
  longRound?: boolean
}) {
  const { text, languageTag } = useStreamLocale()
  const { match, competition: view } = entry
  const { plan, tournament } = view.content
  const [a, b] = matchSides(entry, languageTag)
  const status = matchStatus(entry)
  const round = said === undefined ? matchRound(entry, languageTag) : said
  const datedAt = dated ? match.scheduledAt : null
  const meta: ReactNode[] = [
    status === "PENDING" && <em key="state">{text(...matchStateLabels.PENDING)}</em>,
    round && <RoundLabel key="round" entry={entry} label={round} />,
    competition && (
      <span key="competition" className="tn-fixture-event" title={tournament.name}>
        <CompetitionArt content={view.content} />
        <span>{shortCompetitionName(view)}</span>
      </span>
    ),
  ]
  const line = (
    <Link
      className="tn-fixture"
      to={competitionMatchHref(view.id, match.key)}
      data-live={status === "LIVE" || undefined}
      data-bare={bare || undefined}
      data-dated={dated || undefined}
      data-long-round={longRound || undefined}
    >
      <span className="tn-fixture-time">
        <LocalTime
          value={match.scheduledAt}
          sourceTimeZone={plan.timezone}
          format={clockTime}
          locale={languageTag}
          fallback="–"
          label={
            datedAt
              ? (timeZone) => (
                  <>
                    {formatInZone(datedAt, timeZone, clockTime, languageTag)}
                    <small className="tn-fixture-date">{shortDay(datedAt, timeZone, languageTag)}</small>
                  </>
                )
              : undefined
          }
        />
      </span>
      <RowTeam team={a} />
      <RowScore a={a} b={b} />
      <RowTeam team={b} />
      {!bare && <span className="tn-fixture-meta">{meta}</span>}
      <span className="tn-fixture-format">
        <BestOf games={match.bestOf} inside />
      </span>
    </Link>
  )
  return glance ? (
    <Glanced entry={entry} place="below">
      {line}
    </Glanced>
  ) : (
    line
  )
}
