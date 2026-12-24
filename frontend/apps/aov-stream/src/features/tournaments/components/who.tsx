import type { ReactNode } from "react"
import { Link } from "react-router"
import { EntityPageLink } from "../../../components/go-link"
import { StreamImage } from "../../../components/stream-image"
import { useStreamLocale } from "../../../components/stream-locale"
import { TeamName } from "../../../components/team-name"
import type { PlayerLine } from "../../../lib/end-stats"
import { statsHref } from "../../../lib/statistics-routes"
import type { StatsData } from "./stats-data"
import "./who.css"

/** Who a line of a list is of: their team's logo, their name and a short line under it. */
function Who({
  data,
  teamId,
  name,
  under,
}: {
  data: StatsData
  teamId: string | null
  name: ReactNode
  under?: string | null
}) {
  const team = teamId ? data.view.content.teams[teamId] : undefined
  return (
    <span className="tn-who">
      {team ? (
        <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={team.shortName || team.name} />
      ) : (
        <span />
      )}
      <span>
        <strong>{name}</strong>
        {under && <small>{under}</small>}
      </span>
    </span>
  )
}

/** A player, whose name leads to their own page, over the team they played for last; `note` stands after the team. */
export function PlayerWho({ data, line, note }: { data: StatsData; line: PlayerLine; note?: string | null }) {
  const { text } = useStreamLocale()
  const nickname = data.view.content.players[line.playerId]?.nickname
  const team = line.teamId ? data.view.content.teams[line.teamId] : undefined
  const name = nickname ?? text("Chưa rõ tên", "Name not known")
  return (
    <Who
      data={data}
      teamId={line.teamId}
      name={nickname ? <EntityPageLink kind="PLAYER" id={line.playerId} name={name} /> : name}
      under={[team?.shortName || team?.name, note].filter(Boolean).join(", ")}
    />
  )
}

/** A team, whose name leads to its page over the statistics, over a short line about it. */
export function TeamWho({ data, teamId, note }: { data: StatsData; teamId: string; note?: string | null }) {
  const { text } = useStreamLocale()
  return (
    <Who
      data={data}
      teamId={teamId}
      name={
        <Link to={statsHref(data.view.id, { part: "teams", team: teamId, scope: data.period?.key })}>
          <TeamName team={data.view.content.teams[teamId]} fallback={text("Chưa rõ đội", "Unknown team")} />
        </Link>
      }
      under={note}
    />
  )
}
