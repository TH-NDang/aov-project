import { TeamPlate, type PlatePoint } from "@aov/ui/components/team-plate"
import { plateLook, type PlateTeam } from "@aov/ui/lib/team-plate"
import { StreamImage } from "./stream-image"

/**
 * A team's logo where a match or a schedule names it: on a plate of the team's own colour once the team has one, its
 * tip pointing at the opponent, otherwise the usual logo that follows the theme.
 */
export function TeamMark({ team, name, point = "none" }: { team: PlateTeam; name: string; point?: PlatePoint }) {
  if (plateLook(team)) return <TeamPlate team={team} name={name} point={point} />
  return <StreamImage src={team.logoUrl} darkSrc={team.logoDarkUrl} logo name={name} />
}
