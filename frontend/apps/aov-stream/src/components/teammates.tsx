import { Link } from "react-router"
import type { CompetitionView } from "@aov/community-contracts"
import { usePageLayout } from "@aov/ui/hooks/use-page-layout"
import { teammates } from "../lib/lineup-model"
import { LANE_NAMES } from "../lib/tournament-model"
import { CaptainBadge } from "./captain-badge"
import { Jersey } from "./jersey"
import { useStreamLocale } from "./stream-locale"
import { TeamName } from "./team-name"
import "./teammates.css"

/**
 * Who starts beside a player, from the roster their team registered for `view`: each by the jersey of their lane, which
 * opens them. Nothing while the roster names nobody else.
 */
export function Teammates({ view, teamId, playerId }: { view: CompetitionView; teamId: string; playerId: string }) {
  const { text } = useStreamLocale()
  const compact = usePageLayout() === "compact"
  const team = view.content.teams[teamId]
  const mates = teammates(view, teamId, playerId)
  if (!mates.length || !team) return null
  return (
    <section aria-labelledby={`mates-${playerId}`}>
      <div className="tn-heading">
        <h2 id={`mates-${playerId}`}>
          {text("Đồng đội", "Teammates")}{" "}
          <small>
            <Link to={`/teams/${teamId}`}>
              <TeamName team={team} bare />
            </Link>
          </small>
        </h2>
      </div>
      <ul className="tm">
        {mates.map((mate) => (
          <li key={mate.key}>
            <Jersey
              name={mate.name}
              lane={mate.lane}
              logoUrl={team.logoUrl}
              logoDarkUrl={team.logoDarkUrl}
              size={compact ? 52 : 60}
            />
            <span>
              <strong>
                {mate.to ? <Link to={mate.to}>{mate.name}</Link> : mate.name}
                {mate.captain && <CaptainBadge />}
              </strong>
              <small>{text(LANE_NAMES[mate.lane][0], LANE_NAMES[mate.lane][1])}</small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
