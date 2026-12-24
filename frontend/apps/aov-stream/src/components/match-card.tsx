import { MaybeLogos } from "./maybe-logos"
import { Link } from "react-router"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { Glanced } from "./match-glance"
import { MatchTime } from "./match-time"
import { RoundLabel } from "./round-label"
import { StreamImage } from "./stream-image"
import { useStreamLocale } from "./stream-locale"
import { CompetitionArt } from "./competition-art"
import { bracketRoundOf, roundWeight } from "../lib/bracket-model"
import { matchUnderway } from "../lib/competition-model"
import { competitionMatchHref, matchState, type CompetitionMatch } from "../lib/match-model"
import { matchRound, matchSides, type MatchSide } from "../lib/match-schedule"
import { shortCompetitionName } from "../lib/season-name"
import { useNow } from "../lib/use-now"
import "./match-card.css"
import { BestOf } from "./abbr"
import { Tip } from "./stream-tip"
import { TeamName } from "./team-name"

/** Where a match stands: on now, when it starts, or that its result is still to come. */
export function MatchStatus({ entry, dayNamed }: { entry: CompetitionMatch; dayNamed?: boolean }) {
  const { text } = useStreamLocale()
  const now = useNow()
  if (matchUnderway(entry, now)) return <span className="tn-live">{text("Đang diễn ra", "Live")}</span>
  if (matchState(entry, now) === "PENDING") return <span>{text("Chờ kết quả", "Awaiting result")}</span>
  return <MatchTime entry={entry} dayNamed={dayNamed} />
}

/**
 * One side of a card: its logo, its name and its score, the winner in full strength. On a phone's line the score
 * stands in the middle instead, and the second side faces the first: name, then logo.
 */
export function MatchCardSide({ team, line = false }: { team: MatchSide; line?: boolean }) {
  return (
    <span
      className="tn-match-team"
      data-won={team.won || undefined}
      data-lost={team.lost || undefined}
      data-open={!team.known || undefined}
      data-end={(line && team.side === "b") || undefined}
    >
      {team.known ? (
        <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.name} />
      ) : (
        <MaybeLogos teams={team.maybe} className="tn-match-blank" />
      )}
      <Tip label={team.fullName} cut>
        <strong>
          {team.known ? <TeamName team={{ name: team.fullName, shortName: team.brief }} bare /> : team.brief}
        </strong>
      </Tip>
      {!line && team.score != null && <b>{team.score}</b>}
    </span>
  )
}

/** The score between the two sides of a phone's line, or "vs" while the match has none. */
function MatchScore({ sides: [a, b] }: { sides: [MatchSide, MatchSide] }) {
  if (a.score == null || b.score == null)
    return (
      <span className="tn-match-score" data-none="">
        vs
      </span>
    )
  return (
    <span className="tn-match-score">
      <b data-won={a.won || undefined} data-lost={a.lost || undefined}>
        {a.score}
      </b>
      <span aria-hidden="true">–</span>
      <b data-won={b.won || undefined} data-lost={b.lost || undefined}>
        {b.score}
      </b>
    </span>
  )
}

/**
 * One match as two rows of team and score; on a phone as one line, "FL 4 – 2 SGP" between the two logos. `context` names the competition under the teams, for lists that mix
 * several; inside a competition's own page the round alone takes that line, and `brief` leaves it out. `dayNamed` gives the hour
 * alone, under a heading that names the day.
 */
export function MatchCard({
  entry,
  context = false,
  brief = false,
  dayNamed = false,
}: {
  entry: CompetitionMatch
  context?: boolean
  brief?: boolean
  dayNamed?: boolean
}) {
  const { languageTag, eventName } = useStreamLocale()
  const now = useNow()
  const line = usePageLayout() === "compact"
  const sides = matchSides(entry, languageTag)
  const { competition, match } = entry
  const { tournament } = competition.content
  const round = matchRound(entry, languageTag)
  const stage = bracketRoundOf(entry)
  return (
    <Glanced entry={entry}>
      <Link
        className="tn-match"
        to={competitionMatchHref(competition.id, match.key)}
        data-live={matchUnderway(entry, now) || undefined}
        data-weight={(stage && roundWeight(stage)) ?? undefined}
      >
        <span className="tn-match-head">
          <MatchStatus entry={entry} dayNamed={dayNamed} />
          <span>
            <BestOf games={match.bestOf} inside />
          </span>
        </span>
        {line ? (
          <span className="tn-match-line">
            <MatchCardSide team={sides[0]} line />
            <MatchScore sides={sides} />
            <MatchCardSide team={sides[1]} line />
          </span>
        ) : (
          sides.map((team) => <MatchCardSide key={team.side} team={team} />)
        )}
        {context ? (
          <span className="tn-match-foot" data-context="">
            <CompetitionArt content={competition.content} />
            <span>
              <Tip label={tournament.name} cut>
                <span className="tn-match-competition">{eventName(shortCompetitionName(competition))}</span>
              </Tip>
              <RoundLabel entry={entry} label={round} />
            </span>
          </span>
        ) : (
          !brief &&
          round && (
            <span className="tn-match-foot">
              <RoundLabel entry={entry} label={round} />
            </span>
          )
        )}
      </Link>
    </Glanced>
  )
}
