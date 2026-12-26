import { useMemo } from "react"
import { Link } from "react-router"
import type { Step } from "../../../components/place-trail"
import { StreamIcon } from "../../../components/stream-icon"
import { useStreamLocale } from "../../../components/stream-locale"
import { clubOrder } from "../../../lib/club-model"
import { gamesText } from "../../../lib/feed-words"
import { beside } from "../../../lib/neighbours"
import { namesOf } from "../../../lib/question-words"
import { statsHref, type StatsList, type StatsPlace } from "../../../lib/statistics-routes"
import { teamRecords, type TeamRecord } from "../../../lib/team-draft-model"
import { useGameOrder } from "../../../lib/use-game-order"
import { ClubBans } from "./club-bans"
import { ClubField } from "./club-field"
import { ClubGames } from "./club-games"
import { ClubHead } from "./club-head"
import { ClubPicks } from "./club-picks"
import { ClubPools } from "./club-pools"
import { ClubScript } from "./club-script"
import { ClubSplits } from "./club-splits"
import type { StatsData } from "./stats-data"
import { StatsWhole } from "./stats-whole"
import "./stats-team.css"

/** What the games of a team add up to. A part nothing is recorded for is left out. */
function Analysis({ data, record, versus }: { data: StatsData; record: TeamRecord; versus: string | null }) {
  const { text } = useStreamLocale()
  const heroes = record.games.some(({ side }) => side.picks.length > 0)
  return (
    <div className="tn-club-analysis">
      <ClubField data={data} teamId={record.teamId} versus={versus} />
      {!heroes && (
        <p className="tn-quiet">
          {text("Chưa ghi tướng của các ván này.", "The heroes of these games are not recorded yet.")}
        </p>
      )}
      <ClubPicks data={data} record={record} />
      <ClubBans data={data} record={record} />
      <ClubScript data={data} record={record} />
      <ClubSplits data={data} record={record} />
      <ClubPools key={record.teamId} data={data} record={record} />
    </div>
  )
}

/** The teams before and after this one in their order, which the team's panel steps to; none without one. */
export function useTeamSteps(data: StatsData, record: TeamRecord | null, place: StatsPlace) {
  const { text } = useStreamLocale()
  const { view, feed, period } = data
  const teams = useMemo(
    () => clubOrder(view, teamRecords(feed), period).map((other) => other.teamId),
    [view, feed, period],
  )
  const names = namesOf(view, text)
  const list: StatsList | null = place.list === "games" ? "games" : null
  // The list of another team keeps the order of this one, as the list of another hero does.
  const { order: sort } = useGameOrder()
  const near = beside(teams, record ? teams.indexOf(record.teamId) : -1)
  const step = (team: string | null): Step | null =>
    team
      ? {
          to: statsHref(view.id, { part: "teams", team, list, scope: period?.key, sort: list ? sort : undefined }),
          name: names.team(team),
        }
      : null
  return { before: step(near.before), after: step(near.after) }
}

/**
 * One team in the games counted, in its panel over the statistics: its season on a stage, then how it stands among the
 * teams, what it picks and bans and how it won and lost; or the list of its games, which the button under its head opens.
 */
export function StatsTeam({ data, record, place }: { data: StatsData; record: TeamRecord; place: StatsPlace }) {
  const { text, languageTag } = useStreamLocale()
  const { view, feed, period } = data
  const { teamId } = record
  const names = namesOf(view, text)
  const list: StatsList | null = place.list === "games" ? "games" : null
  const name = view.content.teams[teamId]?.name ?? names.team(teamId)
  const played = record.games.length > 0
  const games = gamesText(record.games.length, text, languageTag)
  const counted = gamesText(feed.games.length, text, languageTag)
  const title = list && played ? text(`${games} của ${name}`, `${games} of ${name}`) : name
  return (
    <div className="tn-club-page">
      <title>{`${title}, ${view.content.tournament.name} — AOV Stream`}</title>
      {played ? (
        <>
          <ClubHead data={data} record={record} />
          {list ? (
            <ClubGames data={data} teamId={teamId} />
          ) : (
            <>
              <Link
                className="tn-club-games-way"
                to={statsHref(view.id, { part: "teams", team: teamId, list: "games", scope: period?.key })}
                preventScrollReset
              >
                {text(`Xem ${games} của ${names.team(teamId)}`, `See the ${games} of ${names.team(teamId)}`)}
                <StreamIcon name="chevronRight" size={16} />
              </Link>
              <Analysis data={data} record={record} versus={place.versus ?? null} />
            </>
          )}
        </>
      ) : (
        <div>
          <p className="tn-quiet">
            {text(`Trong ${counted} này không có ván nào của ${name}.`, `None of these ${counted} is of ${name}.`)}
          </p>
          <StatsWhole to={statsHref(view.id, { part: "teams", team: teamId })} name={name} />
        </div>
      )}
    </div>
  )
}
