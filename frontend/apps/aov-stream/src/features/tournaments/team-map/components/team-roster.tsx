import { Link } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { useStreamLocale } from "../../../../components/stream-locale"
import { rosterAt, sceneLineup } from "../../../../lib/scene-model"
import { shortCompetitionName } from "../../../../lib/season-name"
import { competitionQuery } from "../../../../lib/tournament-api"
import { Names, SceneLanes } from "../../components/scene-team"
import type { RosterPlace } from "../model/plan-book"
import "./team-roster.css"

/**
 * The starters a team went to its newest competition with, and its first coach. The scene tells those of a team that
 * plays now; those of a year gone by are read from the competition itself, once the team is open.
 */
export function TeamRoster({ teamId, roster: { view, team } }: { teamId: string; roster: RosterPlace }) {
  const { text, eventName } = useStreamLocale()
  const whole = useQuery({ ...competitionQuery(view.id), enabled: !team })
  const roster = team ?? (whole.data && rosterAt(whole.data, teamId))
  if (!roster && !whole.isPending) return null
  const { lanes } = sceneLineup(roster?.players ?? [])
  const starters = roster?.players.filter(({ status }) => status !== "SUBSTITUTE") ?? []
  if (roster && !starters.length) return null
  const event = eventName(shortCompetitionName(view))
  return (
    <section className="tm-roster" aria-busy={!roster || undefined}>
      <h3>
        {text("Đội hình chính ở", "Starters at")} <Link to={`/competitions/${view.id}`}>{event}</Link>
      </h3>
      {!roster ? (
        <span className="hub-skeleton tm-roster-ghost" />
      ) : lanes.length && lanes.every(({ players }) => players.length) ? (
        <SceneLanes lanes={lanes} coaches={roster.staff.filter(({ role }) => role === "COACH")} tight />
      ) : (
        // An old record often leaves out who played where.
        <p>
          <Names people={starters} kind="PLAYER" />
        </p>
      )}
    </section>
  )
}
