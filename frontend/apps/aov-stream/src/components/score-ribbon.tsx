import { MaybeLogos } from "./maybe-logos"
import { useMemo } from "react"
import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { formatInZone, useUserTimeZone } from "@aov/ui/lib/time-zone"
import { MatchStatus } from "./match-card"
import { MatchTime } from "./match-time"
import { RoundLabel } from "./round-label"
import { StreamIcon } from "./stream-icon"
import { StreamImage } from "./stream-image"
import { useStreamLocale } from "./stream-locale"
import { CompetitionArt } from "./competition-art"
import { eventMatches, matchUnderway } from "../lib/competition-model"
import { competitionMatches, competitionMatchHref, type CompetitionMatch } from "../lib/match-model"
import { dayHeading, matchRound, matchSides, scheduleGroups, scheduleParts } from "../lib/match-schedule"
import type { ScheduleGroup } from "../lib/match-schedule"
import { dayMonthInZone } from "../lib/match-time"
import { shortCompetitionName } from "../lib/season-name"
import { useNow } from "../lib/use-now"
import { Tip } from "./stream-tip"
import "./score-ribbon.css"

/** Matches the ribbon holds: those ahead, then the latest results. The whole schedule is one press away. */
const AHEAD = 10
const RESULTS = 14

const keyOf = ({ competition, match }: CompetitionMatch) => `${competition.id}:${match.key}`

/**
 * Every tournament's matches in one line, the way the board around an arena runs: what is on, what comes next, then
 * the latest results, day by day. `staged` are the events whose own stage already shows their nearest matches, which
 * the line then leaves out.
 */
export function ScoreRibbon({ items, staged = [] }: { items: CompetitionView[]; staged?: CompetitionView[] }) {
  const { text } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const now = useNow()
  const parts = useMemo(() => {
    const onStage = new Set(
      staged.flatMap((event) => eventMatches(competitionMatches([event]), now).map((entry) => keyOf(entry))),
    )
    return scheduleParts(
      competitionMatches(items).filter((entry) => !onStage.has(keyOf(entry))),
      now,
    )
  }, [items, staged, now])
  const ahead = parts.upcoming.filter((entry) => entry.match.scheduledAt).slice(0, AHEAD)
  const results = parts.results.filter((entry) => entry.match.scheduledAt).slice(0, RESULTS)
  if (!ahead.length && !results.length) return null
  return (
    <section className="tn-ribbon" aria-labelledby="scores-ribbon">
      <div className="tn-ribbon-head">
        <h2 id="scores-ribbon">{text("Lịch & kết quả", "Schedule & results")}</h2>
        <Link to="/competitions?tab=schedule">
          {text("Xem tất cả", "See all")}
          <StreamIcon name="chevronRight" size={14} />
        </Link>
      </div>
      <div
        className="tn-ribbon-row"
        tabIndex={0}
        role="group"
        aria-label={text("Trận sắp diễn ra và kết quả mới nhất", "Upcoming matches and latest results")}
      >
        {[...scheduleGroups(ahead, timeZone, now), ...scheduleGroups(results, timeZone, now)].map((group, at) => (
          <Day key={`${at}:${group.key}`} group={group} />
        ))}
      </div>
    </section>
  )
}

/** A day of the ribbon: its name once, then its matches side by side. */
function Day({ group }: { group: ScheduleGroup }) {
  const { text, languageTag } = useStreamLocale()
  const timeZone = useUserTimeZone()
  const now = useNow()
  const near = group.at == null ? null : dayHeading(group.at, timeZone, now, languageTag).near
  return (
    <section className="tn-ribbon-day">
      <h3>
        {group.key === "live" ? (
          <span className="tn-live">{text("Đang đấu", "Live")}</span>
        ) : group.at == null ? (
          text("Chờ lịch", "To be scheduled")
        ) : (
          (near ??
          `${formatInZone(group.at, timeZone, { weekday: "short" }, languageTag)}, ${dayMonthInZone(group.at, timeZone, languageTag)}`)
        )}
      </h3>
      <div>
        {group.items.map((entry) => (
          <Score key={keyOf(entry)} entry={entry} live={group.key === "live"} />
        ))}
      </div>
    </section>
  )
}

/** A match: its state (the hour it started, under a day that already says it is on), its event, sides and round. */
function Score({ entry, live }: { entry: CompetitionMatch; live: boolean }) {
  const { languageTag, eventName } = useStreamLocale()
  const now = useNow()
  const { competition, match } = entry
  const { tournament } = competition.content
  return (
    <Link
      className="tn-score"
      to={competitionMatchHref(competition.id, match.key)}
      data-live={matchUnderway(entry, now) || undefined}
    >
      <span className="tn-score-head">
        {live ? <MatchTime entry={entry} dayNamed /> : <MatchStatus entry={entry} dayNamed />}
        <Tip label={tournament.name} cut>
          <span className="tn-score-event">
            <CompetitionArt content={competition.content} />
            <span className="sr-only">{eventName(shortCompetitionName(competition))}</span>
          </span>
        </Tip>
      </span>
      {matchSides(entry, languageTag).map((team) => (
        <span
          key={team.side}
          className="tn-score-team"
          data-won={team.won || undefined}
          data-lost={team.lost || undefined}
          data-open={!team.known || undefined}
        >
          {team.known ? (
            <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.name} />
          ) : (
            <MaybeLogos teams={team.maybe} className="tn-score-blank" />
          )}
          <Tip label={team.fullName} cut>
            <strong>{team.brief}</strong>
          </Tip>
          {team.score != null && <b>{team.score}</b>}
        </span>
      ))}
      <span className="tn-score-round">
        <RoundLabel entry={entry} label={matchRound(entry, languageTag)} />
      </span>
    </Link>
  )
}
