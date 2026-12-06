import { useRef } from "react"
import { Link } from "react-router"
import { LocalTime } from "@aov/ui/components/local-time"
import { MatchTime } from "../../../components/match-time"
import { PlaceSteps, PlaceTrail, useSections, type Place, type Step } from "../../../components/place-trail"
import { competitionMark } from "../components/competition-mark"
import { StreamShell } from "../../../components/stream-shell"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { useWatch } from "../../../components/use-watch"
import { seriesHonour } from "../../../lib/champion-model"
import { timeUntil } from "../../../lib/countdown"
import { mvpOf } from "../../../lib/crew-model"
import { competitionMatches, competitionMatchHref, type CompetitionMatch } from "../../../lib/match-model"
import { matchSides, scheduleParts } from "../../../lib/match-schedule"
import { shortCompetitionName } from "../../../lib/season-name"
import { useNow } from "../../../lib/use-now"
import { MatchCrew, MvpFact } from "../components/competition-people"
import { MatchCompare } from "../components/match-compare"
import { GameFocus } from "../components/game-focus"
import { MatchBar, MatchHead, SeriesTrack } from "../components/match-head"
import { matchStateLabels, matchStatus } from "../components/match-row"
import { MatchGames, MatchNotes } from "../components/match-games"
import { MatchGlances } from "../components/match-glances"
import { NameGlances } from "../components/name-glances"
import { ScheduleDays } from "../components/schedule-list"
import { SeriesDraft } from "../components/series-draft"
import { useMatch } from "../components/use-match"
import { useMatchWatch, useRoom } from "../components/use-match-watch"
import { WatchRoom } from "../components/watch-room"
import { WatchStart } from "../components/watch-start"
import { StreamHead } from "../../../components/stream-head"
import "./match-page.css"

/**
 * Other matches shown under a match: enough to see how both teams are doing without becoming a schedule, and fewer
 * under a video that stands on the page.
 */
const OTHERS = { page: 6, video: 4 }

/**
 * The other matches of both teams in the same competition: the next ones first, then their latest results. It gives
 * a match without recorded games somewhere to go on from.
 */
function OtherMatches({ entry, count }: { entry: CompetitionMatch; count: number }) {
  const { text } = useStreamLocale()
  const teams = matchSides(entry).flatMap((side) => side.teamId ?? [])
  const { upcoming, results } = scheduleParts(
    competitionMatches([entry.competition]).filter(
      (other) =>
        other.match.key !== entry.match.key &&
        matchSides(other).some((side) => side.teamId != null && teams.includes(side.teamId)),
    ),
  )
  const ahead = upcoming.slice(0, count / 2)
  const played = results.slice(0, count - ahead.length)
  if (!ahead.length && !played.length) return null
  return (
    <section className="tn-schedule-part" aria-labelledby="match-others">
      <div className="tn-heading" data-flush="">
        <h2 id="match-others">
          {text("Trận khác của hai đội", "Other matches of the two teams")}{" "}
          <small>{text("trong giải này", "in this tournament")}</small>
        </h2>
      </div>
      <ScheduleDays entries={ahead} part="upcoming" />
      <ScheduleDays entries={played} part="results" />
    </section>
  )
}

/** What stands in place of the score: on now, or how long until the match starts. */
function MatchClock({ entry }: { entry: CompetitionMatch }) {
  const { text, languageTag } = useStreamLocale()
  const now = useNow()
  const status = matchStatus(entry, now)
  const left = timeUntil(Date.parse(entry.match.scheduledAt || ""), now, languageTag)
  return (
    <span className="tn-duel-when">
      {status === "LIVE" ? (
        <span className="tn-live">{text(...matchStateLabels.LIVE)}</span>
      ) : left ? (
        <strong>{left}</strong>
      ) : (
        <strong>{text(matchStateLabels[status][0], matchStateLabels[status][1])}</strong>
      )}
      {status !== "UNSCHEDULED" && (
        <span>
          <MatchTime entry={entry} />
        </span>
      )}
    </span>
  )
}

export function MatchPage() {
  const { text, languageTag } = useStreamLocale()
  const match = useMatch()
  const { entry, head, beside, list, series, scheduledAt, tournamentId, competitionName } = match
  // The competition names the MVP of each match; a match opened without it finds the player among its games.
  const mvp = mvpOf(series?.mvpPlayerId, entry?.competition.content.players, ...list.map((game) => game.players))
  const honour = entry ? seriesHonour(entry) : "POM"
  const scored = head?.teams.every((team) => team.score != null)
  const { tournaments } = useSections()
  const competition = entry?.competition
  const up: Place = tournamentId
    ? {
        to: `/competitions/${tournamentId}?tab=matches`,
        name: competitionName || text("Giải đấu", "Tournament"),
        short: competition && shortCompetitionName(competition),
        mark: competition && competitionMark(competition.content),
      }
    : { to: "/competitions?tab=schedule", name: text("Lịch & kết quả", "Schedule & results") }
  const places = [tournaments, up]
  const { film, waiting, facts, address } = useMatchWatch(match, { up, mvp, honour })
  const { room, onOpened } = useRoom(film, address)
  const told = useWatch((view) => view.done)
  const place = useRef<HTMLDivElement>(null)
  const step = (other: CompetitionMatch | null): Step | null => {
    if (!other) return null
    const [a, b] = matchSides(other, languageTag)
    return { to: competitionMatchHref(other.competition.id, other.match.key), name: `${a.name} – ${b.name}` }
  }
  const steps = beside && (
    <PlaceSteps
      label={text("Trận liền kề", "Matches before and after")}
      before={step(beside.before)}
      after={step(beside.after)}
    />
  )
  return (
    <StreamShell>
      <MatchGlances>
        <NameGlances view={entry?.competition}>
          <StreamHead
            title={`${head ? `${head.teams[0].name} vs ${head.teams[1].name}` : text("Trận đấu", "Match")} — AOV Stream`}
            description={
              head
                ? text(
                    `${head.teams[0].name} gặp ${head.teams[1].name}${competitionName ? ` tại ${competitionName}` : ""}: tỷ số, đội hình và từng ván đấu Liên Quân Mobile.`,
                    `${head.teams[0].name} against ${head.teams[1].name}${competitionName ? ` at ${competitionName}` : ""}: score, lineups and every Arena of Valor game.`,
                  )
                : undefined
            }
          />
          <div className="tn-match-page">
            {match.loading ? (
              <div
                className="tn-duel-skeleton hub-skeleton"
                role="status"
                aria-label={text("Đang mở trận đấu", "Opening the match")}
              />
            ) : !head ? (
              <div className="hub-state" role="alert">
                <h1>{text("Chưa mở được trận đấu", "The match could not be opened")}</h1>
                <p>
                  {text(
                    "Trận chưa được xuất bản hoặc liên kết không còn dùng được.",
                    "The match is not published, or the link no longer works.",
                  )}
                </p>
                <div className="hub-state-actions">
                  <button type="button" className="cp-button cp-primary" onClick={match.retry}>
                    {text("Thử lại", "Retry")}
                  </button>
                  <Link className="cp-button" to="/competitions?tab=schedule">
                    {text("Xem lịch và kết quả", "See schedule and results")}
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="tn-match-top">
                  {room && film && facts ? (
                    <>
                      <div ref={place} className="tn-match-room" data-place-head="">
                        <WatchRoom match={film} facts={facts} />
                      </div>
                      <MatchBar head={head} at={place} bar={{ places, steps }} told={told} />
                    </>
                  ) : (
                    <MatchHead
                      head={head}
                      trail={<PlaceTrail places={places} steps={steps} />}
                      bar={{ places, steps }}
                      center={entry && <MatchClock entry={entry} />}
                      facts={
                        scored &&
                        scheduledAt && (
                          <span>
                            <StreamIcon name="calendar" size={15} />
                            <LocalTime
                              value={scheduledAt}
                              sourceTimeZone={entry?.competition.content.plan.timezone}
                              locale={languageTag}
                            />
                          </span>
                        )
                      }
                      actions={
                        (film || waiting) && (
                          <WatchStart match={film} waiting={waiting} address={address} onOpened={onOpened} />
                        )
                      }
                      more={scored && mvp && <MvpFact honour={honour} player={mvp} />}
                      foot={!film && list.length > 0 && <SeriesTrack games={list} />}
                    />
                  )}
                </div>
                {film ? (
                  // The video stands on the page, and under it the game it is in.
                  <>
                    <GameFocus film={film} address={address} />
                    <MatchNotes match={match} film={film} pair />
                    {entry && <MatchCompare entry={entry} small />}
                  </>
                ) : (
                  <>
                    {/* Before a match, how the teams compare is what there is to read; after it, its games are. */}
                    {entry && !scored && <MatchCompare entry={entry} />}
                    <MatchGames match={match} />
                    {list.length > 1 && (
                      <SeriesDraft games={list} teamIds={[list[0]!.series.teamAId, list[0]!.series.teamBId]} />
                    )}
                    {entry && scored && <MatchCompare entry={entry} />}
                  </>
                )}
                {entry && <MatchCrew crew={series?.broadcast} people={entry.competition.content.people} />}
                {entry && <OtherMatches entry={entry} count={film ? OTHERS.video : OTHERS.page} />}
              </>
            )}
          </div>
        </NameGlances>
      </MatchGlances>
    </StreamShell>
  )
}
