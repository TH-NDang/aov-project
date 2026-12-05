import { Link } from "react-router"
import { Glanced } from "../../../components/match-glance"
import { formatInZone, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon } from "../../../components/stream-icon"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { matchUnderway } from "../../../lib/competition-model"
import { dayAround, type MatchDay } from "../../../lib/match-days"
import { competitionMatchHref, matchState, type CompetitionMatch } from "../../../lib/match-model"
import { dayHeading, matchSides } from "../../../lib/match-schedule"
import { dayMonthInZone, matchClock } from "../../../lib/match-time"
import type { RecordBoard } from "../../../lib/record-board"
import { useNow } from "../../../lib/use-now"
import "./today-matches.css"

/** What a match of the day says beside its teams: on now, or started without a result yet. */
function MatchTag({ entry, now }: { entry: CompetitionMatch; now: number }) {
  const { text } = useStreamLocale()
  if (matchUnderway(entry, now)) return <span data-tag="live">{text("Đang đấu", "Live")}</span>
  if (matchState(entry, now) === "PENDING")
    return <span data-tag="open">{text("Chưa có kết quả", "No result yet")}</span>
  return null
}

/** One match of the day: its hour on the line of the day, its two teams and their scores. */
function DayMatch({ entry, zone, now }: { entry: CompetitionMatch; zone: string; now: number }) {
  const { languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const at = Date.parse(entry.match.scheduledAt || "")
  const state = matchUnderway(entry, now) ? "live" : entry.result?.scoreA != null ? "done" : "ahead"
  return (
    <li data-state={state}>
      <time dateTime={entry.match.scheduledAt ?? undefined}>{matchClock(at, zone, languageTag)}</time>
      <Glanced entry={entry}>
        <Link to={competitionMatchHref(entry.competition.id, entry.match.key)}>
          {matchSides(entry, languageTag).map((side) => (
            <span
              key={side.side}
              className="tn-today-side"
              data-won={side.won || undefined}
              data-lost={side.lost || undefined}
            >
              <StreamImage src={side.logoUrl} darkSrc={side.logoDarkUrl} logo name={side.fullName} />
              <span title={side.fullName}>{compact ? side.name : side.fullName}</span>
              <b>{side.score}</b>
            </span>
          ))}
          <MatchTag entry={entry} now={now} />
        </Link>
      </Glanced>
    </li>
  )
}

/**
 * The matches of the day a competition is read at: today's, or else the next day's, each on a line of the day by its
 * hour, the one on now lit. Under them how many matches the day before had, and the way to the whole schedule.
 */
export function TodayMatches({ matches, open }: { matches: CompetitionMatch[]; open: () => void }) {
  const { text, languageTag } = useStreamLocale()
  const zone = useUserTimeZone()
  const now = useNow()
  const around = dayAround(matches, zone, now)
  if (!around) return null
  const { shown, previous } = around
  const { near, date } = dayHeading(shown.at, zone, now, languageTag)
  const before =
    previous && (dayHeading(previous.at, zone, now, languageTag).near ?? dayMonthInZone(previous.at, zone, languageTag))
  const played = previous?.items.length ?? 0
  return (
    <section className="tn-today" aria-labelledby="tn-today-title">
      <div className="tn-heading">
        <h2 id="tn-today-title">
          {near ?? dayMonthInZone(shown.at, zone, languageTag)} <small>{date}</small>
        </h2>
      </div>
      <div className="tn-today-card">
        <ol>
          {shown.items.map((entry) => (
            <DayMatch key={entry.match.key} entry={entry} zone={zone} now={now} />
          ))}
        </ol>
        <footer>
          {before && (
            <span>
              {text(`${before}: ${played} trận`, `${before}: ${played} ${played === 1 ? "match" : "matches"}`)}
            </span>
          )}
          <button type="button" onClick={open}>
            {text("Lịch thi đấu", "Schedule")}
            <StreamIcon name="chevronRight" size={15} />
          </button>
        </footer>
      </div>
    </section>
  )
}

/**
 * What comes after the day shown: the next day with matches, or, in a stage played on records, the next round whose
 * pairings wait for the one before it to end.
 */
export function NextUp({
  matches,
  board,
  stage,
}: {
  matches: CompetitionMatch[]
  board: RecordBoard | null
  stage?: string
}) {
  const { text, languageTag } = useStreamLocale()
  const zone = useUserTimeZone()
  const now = useNow()
  const next: MatchDay | null = dayAround(matches, zone, now)?.next ?? null
  if (next) {
    const { near } = dayHeading(next.at, zone, now, languageTag)
    const weekday = formatInZone(next.at, zone, { weekday: "short" }, languageTag)
    const clock = matchClock(next.at, zone, languageTag)
    return (
      <p className="tn-next">
        <span className="tn-next-day">
          <small>{near ?? weekday}</small>
          <b>{dayMonthInZone(next.at, zone, languageTag)}</b>
        </span>
        <span className="tn-next-what">
          <strong>
            {text(`${next.items.length} trận`, `${next.items.length} ${next.items.length === 1 ? "match" : "matches"}`)}
          </strong>
          <span>{text(`Từ ${clock}`, `From ${clock}`)}</span>
        </span>
      </p>
    )
  }
  if (!board || !stage) return null
  // The first round of the stage none of whose teams is known yet.
  const own = matches.filter(({ match }) => match.stageCode === stage)
  const unpaired = (round: number) =>
    own
      .filter(({ match }) => match.round === round)
      .every((entry) => matchSides(entry, languageTag).every((side) => !side.known))
  const round = [...new Set(own.map(({ match }) => match.round))].sort((x, y) => x - y).find((item) => unpaired(item))
  const open = own.filter(({ match }) => match.round === round)
  if (round == null || round < 2 || !open.length) return null
  return (
    <p className="tn-next">
      <span className="tn-next-day">
        <small>{text("Lượt", "Round")}</small>
        <b>{round}</b>
      </span>
      <span className="tn-next-what">
        <strong>{text(`${open.length} trận`, `${open.length} ${open.length === 1 ? "match" : "matches"}`)}</strong>
        <span>{text(`Xếp cặp khi xong lượt ${round - 1}`, `Paired once round ${round - 1} is over`)}</span>
      </span>
    </p>
  )
}
