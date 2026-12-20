import { Link } from "react-router"
import { Glanced } from "../../../components/match-glance"
import { useUserTimeZone } from "@aov/ui/lib/time-zone"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { StreamIcon } from "../../../components/stream-icon"
import { MaybeLogos } from "../../../components/maybe-logos"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { matchUnderway } from "../../../lib/competition-model"
import { stageName } from "../../../lib/match-labels"
import { dayAround, type MatchDay } from "../../../lib/match-days"
import { competitionMatchHref, matchState, type CompetitionMatch } from "../../../lib/match-model"
import { dayHeading, matchSides, unpairedOnDay, type MatchSide } from "../../../lib/match-schedule"
import { dayMonthInZone, matchClock } from "../../../lib/match-time"
import type { RecordBoard } from "../../../lib/record-board"
import { useEntryState } from "../../../lib/use-entry-state"
import { useNow } from "../../../lib/use-now"
import { NextUp } from "./next-up"
import { Tip } from "../../../components/stream-tip"
import "./today-matches.css"

/**
 * What a match of the day says beside its teams: on now, or started without a result yet. On a phone's one-line row
 * the red of the line says "on now" already, so a screen reader alone hears it.
 */
function MatchTag({ entry, now, row }: { entry: CompetitionMatch; now: number; row: boolean }) {
  const { text } = useStreamLocale()
  if (matchUnderway(entry, now))
    return (
      <span data-tag="live" className={row ? "sr-only" : undefined}>
        {text("Đang đấu", "Live")}
      </span>
    )
  if (matchState(entry, now) === "PENDING")
    return <span data-tag="open">{text("Chưa có kết quả", "No result yet")}</span>
  return null
}

/**
 * One team of a match of the day: its logo, its name and its score. On a phone's one-line row the second team is
 * mirrored, its score first, so both scores meet in the middle. A slot still open names the teams that may still come
 * to it, their logos faded in its plate, and says in its tip which match it waits for; with too many to name, it says
 * that match in full.
 */
function DaySide({ side, row }: { side: MatchSide; row: boolean }) {
  const logo = side.known ? (
    <StreamImage src={side.logoUrl} darkSrc={side.logoDarkUrl} logo name={side.fullName} />
  ) : (
    <MaybeLogos teams={side.maybe} className="tn-today-slot" />
  )
  const name = side.choice ? (
    <Tip label={side.fullName}>
      <span>{side.choice}</span>
    </Tip>
  ) : (
    <Tip label={side.fullName} cut>
      <span>{row ? side.name : side.fullName}</span>
    </Tip>
  )
  const score = <b>{side.score}</b>
  return (
    <span
      className="tn-today-side"
      data-side={side.side}
      data-won={side.won || undefined}
      data-lost={side.lost || undefined}
      data-open={!side.known || undefined}
    >
      {row && side.side === "b" ? (
        <>
          {score}
          {name}
          {logo}
        </>
      ) : (
        <>
          {logo}
          {name}
          {score}
        </>
      )}
    </span>
  )
}

/**
 * One match of the day: its hour on the line of the day, its two teams and their scores. A phone gives a match whose
 * teams are known one row, the teams by their short names either side of the score. A match with a slot still open
 * keeps a line for each side: the names of open slots are long and alike, such as the losers of two quarter-finals.
 */
function DayMatch({ entry, zone, now }: { entry: CompetitionMatch; zone: string; now: number }) {
  const { languageTag } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const at = Date.parse(entry.match.scheduledAt || "")
  const state = matchUnderway(entry, now) ? "live" : entry.result?.scoreA != null ? "done" : "ahead"
  const [a, b] = matchSides(entry, languageTag)
  const row = compact && a.known && b.known
  return (
    <li data-state={state} data-row={row || undefined}>
      {/* A match set for the day before its hour is known has none to show. */}
      {!Number.isNaN(at) && <time dateTime={entry.match.scheduledAt!}>{matchClock(at, zone, languageTag)}</time>}
      <Glanced entry={entry}>
        <Link to={competitionMatchHref(entry.competition.id, entry.match.key)}>
          <DaySide side={a} row={row} />
          {row && <span className="tn-today-vs">{a.score != null && b.score != null ? "–" : "vs"}</span>}
          <DaySide side={b} row={row} />
          <MatchTag entry={entry} now={now} row={row} />
        </Link>
      </Glanced>
    </li>
  )
}

/** A day's matches whose teams are not paired yet, such as a Swiss round's, as one line: how many, and of which stage. */
function Unpaired({ entry, count }: { entry: CompetitionMatch; count: number }) {
  const { text } = useStreamLocale()
  const stage = entry.competition.content.plan.stages.find(({ code }) => code === entry.match.stageCode)
  return (
    <li data-state="open">
      <p className="tn-today-open">
        {stage && <strong>{stageName(stage.name)}</strong>}
        <span>{text(`${count} trận chờ xếp cặp`, `${count} ${count === 1 ? "match" : "matches"} to be paired`)}</span>
      </p>
    </li>
  )
}

/** The days the card can show: the one it is read at, the one before it and the one after it. */
type DayPick = "shown" | "previous" | "next"

/**
 * The matches of the day a competition is read at: today's, or else the next day's, each on a line of the day by its
 * hour, the latest on top, so what is to come and what is on now stand over what is over; the one on now lit. The day
 * before and the day after show in its place on a press, and Back finds the day the reader left. Under it the way to the
 * whole schedule, and the ticket of the day after.
 */
export function TodayMatches({
  matches,
  board,
  stage,
  open,
}: {
  matches: CompetitionMatch[]
  /** The stage on now where it is played on records, whose next round may wait for its pairings. */
  board: RecordBoard | null
  stage?: string
  open: () => void
}) {
  const { text, languageTag } = useStreamLocale()
  const zone = useUserTimeZone()
  const now = useNow()
  const [pick, setPick] = useEntryState<DayPick>("today-day", "shown")
  const around = dayAround(matches, zone, now)
  const ticket = (next: MatchDay | null) => (
    <NextUp
      next={next}
      matches={matches}
      board={board}
      stage={stage}
      pressed={pick === "next" && !!next}
      onPress={() => setPick(pick === "next" ? "shown" : "next")}
    />
  )
  if (!around) return ticket(null)
  const { shown, previous } = around
  const day = around[pick] ?? shown
  const word = (at: number) => dayHeading(at, zone, now, languageTag).near ?? dayMonthInZone(at, zone, languageTag)
  const heading = word(day.at)
  const { date } = dayHeading(day.at, zone, now, languageTag)
  const played = previous?.items.length ?? 0
  // Matches set for the day whose teams wait for the round before say how many they are, not a row each of open slots.
  const { undecided, rest } = unpairedOnDay(day.items, "stage")
  return (
    <>
      <section className="tn-today" aria-labelledby="tn-today-title" data-toc={heading}>
        <div className="tn-heading">
          {/* The day changes in place on a press; a screen reader hears which one it became. */}
          <h2 id="tn-today-title" aria-live="polite">
            {heading} <small>{date}</small>
          </h2>
        </div>
        <div className="tn-today-card">
          <ol>
            {undecided.map(({ entry, count }) => (
              <Unpaired key={entry.match.stageCode} entry={entry} count={count} />
            ))}
            {[...rest].reverse().map((entry) => (
              <DayMatch key={entry.match.key} entry={entry} zone={zone} now={now} />
            ))}
          </ol>
          <footer>
            {/* The button names the day it leads to: the day before, or back to the day the card is read at. */}
            {day !== shown ? (
              <button type="button" className="tn-today-day" onClick={() => setPick("shown")}>
                {day === previous ? null : <StreamIcon name="chevronLeft" size={15} />}
                {word(shown.at)}
                {day === previous ? <StreamIcon name="chevronRight" size={15} /> : null}
              </button>
            ) : (
              previous && (
                <button type="button" className="tn-today-day" onClick={() => setPick("previous")}>
                  <StreamIcon name="chevronLeft" size={15} />
                  {text(
                    `${word(previous.at)}: ${played} trận`,
                    `${word(previous.at)}: ${played} ${played === 1 ? "match" : "matches"}`,
                  )}
                </button>
              )
            )}
            <button type="button" className="tn-today-all" onClick={open}>
              {text("Lịch thi đấu", "Schedule")}
              <StreamIcon name="chevronRight" size={15} />
            </button>
          </footer>
        </div>
      </section>
      {ticket(around.next)}
    </>
  )
}
