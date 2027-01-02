import { useRef } from "react"
import { useArrived } from "@aov/ui/hooks/use-arrived"
import { Link, Navigate } from "react-router"
import { LocalTime } from "@aov/ui/components/local-time"
import { MatchTime } from "../../../components/match-time"
import { PlaceSteps, type Place, type Step } from "../../../components/place-trail"
import { competitionMark } from "../components/competition-mark"
import { StreamShell } from "../../../components/stream-shell"
import { PageSkeleton } from "../../../components/page-skeleton"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { seriesHonour } from "../../../lib/champion-model"
import { timeUntil } from "../../../lib/countdown"
import { mvpOf } from "../../../lib/crew-model"
import { competitionMatchHref, type CompetitionMatch } from "../../../lib/match-model"
import { matchSides } from "../../../lib/match-schedule"
import { shortCompetitionName } from "../../../lib/season-name"
import { useNow } from "../../../lib/use-now"
import { TO_STAY } from "../../../lib/watch-routes"
import { MatchCrew, MvpFact } from "../components/competition-people"
import { MatchBar, MatchHead } from "../components/match-head"
import { matchStateLabels, matchStatus } from "../components/match-row"
import { FilmNumbers } from "../components/film-numbers"
import { MatchForecast } from "../components/match-forecast"
import { MatchGames, MatchNotes } from "../components/match-games"
import { MatchGlances } from "../components/match-glances"
import { NameGlances } from "../components/name-glances"
import { SeriesDraft } from "../components/series-draft"
import { TeamsBefore } from "../components/teams-before"
import { MatchWay } from "../components/match-way"
import { useMatch } from "../components/use-match"
import { useMatchWatch, useRoom } from "../components/use-match-watch"
import { RoomStandIn, WatchRoom } from "../components/watch-room"
import { PlayerViews } from "../../../components/player-views"
import { StreamHead } from "../../../components/stream-head"
import { matchMeta } from "../../../lib/seo/page-meta"
import "./match-page.css"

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
  const { text, languageTag, eventName } = useStreamLocale()
  const match = useMatch()
  // What replaces the skeleton fades in rather than jumping into place.
  const arrived = useArrived(match.loading)
  const { entry, head, beside, list, series, scheduledAt, tournamentId, competitionName } = match
  // The competition names the MVP of each match; a match opened without it finds the player among its games.
  const mvp = mvpOf(series?.mvpPlayerId, entry?.competition.content.players, ...list.map((game) => game.players))
  const honour = entry ? seriesHonour(entry) : "POTM"
  const scored = head?.teams.every((team) => team.score != null)
  const competition = entry?.competition
  const up: Place = tournamentId
    ? {
        to: `/competitions/${tournamentId}?tab=matches`,
        name: competitionName ? eventName(competitionName) : text("Giải đấu", "Tournament"),
        short: competition && eventName(shortCompetitionName(competition)),
        mark: competition && competitionMark(competition.content),
      }
    : { to: "/competitions?tab=schedule", name: text("Lịch & kết quả", "Schedule & results") }
  const { film, coming, facts, address, elsewhere } = useMatchWatch(match, { up, mvp, honour })
  const { room, none, named } = useRoom(film, address)
  // A match with a video is watched in its room, which stands in place of its head.
  const shown = facts && !none ? film : null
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
  if (elsewhere) return <Navigate to={elsewhere} state={TO_STAY} replace />
  return (
    <StreamShell ownTop={match.loading || !!head}>
      <MatchGlances>
        <NameGlances view={entry?.competition}>
          {entry ? (
            <StreamHead {...matchMeta(entry, languageTag)} />
          ) : (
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
          )}
          <div className="tn-match-page" data-arrived={arrived || undefined}>
            {match.loading ? (
              <PageSkeleton shape="match" />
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
                  {shown || coming ? (
                    <>
                      <div ref={place} className="tn-match-room" data-place-head="">
                        {room && shown && facts ? (
                          <WatchRoom match={shown} facts={facts} named={named} />
                        ) : (
                          <RoomStandIn match={shown} />
                        )}
                      </div>
                      <MatchBar head={head} at={place} bar={{ up, steps }} room />
                    </>
                  ) : (
                    <MatchHead
                      head={head}
                      bar={{ up, steps }}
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
                      more={scored && mvp && <MvpFact honour={honour} player={mvp} />}
                    />
                  )}
                </div>
                {shown ? (
                  // Beside the video stands the game it is in, and under it its numbers; then what is said of the whole
                  // match. While the match is open, what to expect of it comes first.
                  <>
                    {!scored && <MatchForecast match={match} />}
                    <FilmNumbers match={shown} />
                    {scored && <MatchForecast match={match} />}
                    <MatchNotes match={match} film={shown} />
                  </>
                ) : (
                  !coming && (
                    <>
                      {/* Before a match, how the teams came into it is what there is to read; after it, its games are. */}
                      {entry && !scored && <MatchWay entry={entry} />}
                      {!scored && <MatchForecast match={match} />}
                      {entry && !scored && <TeamsBefore entry={entry} />}
                      <MatchGames match={match} />
                      {list.length > 1 && (
                        <SeriesDraft games={list} teamIds={[list[0]!.series.teamAId, list[0]!.series.teamBId]} />
                      )}
                      {scored && <MatchForecast match={match} />}
                      {entry && scored && <TeamsBefore entry={entry} />}
                    </>
                  )
                )}
                {match.linkedSeriesId && scored && <PlayerViews seriesId={match.linkedSeriesId} />}
                {entry && <MatchCrew crew={series?.broadcast} people={entry.competition.content.people} />}
              </>
            )}
          </div>
        </NameGlances>
      </MatchGlances>
    </StreamShell>
  )
}
