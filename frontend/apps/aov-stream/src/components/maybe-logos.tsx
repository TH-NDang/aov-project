import type { MaybeTeam } from "../lib/match-schedule"
import { StreamImage } from "./stream-image"
import "./maybe-logos.css"

/**
 * The place of an open slot's logo, holding faded the logos of the teams that may still come to it: one fills it, two
 * share it corner to corner, three or four sit in its quarters. With none it stays an empty frame. `className` gives the
 * size and frame of the place it stands in.
 */
export function MaybeLogos({ teams, className }: { teams: MaybeTeam[]; className: string }) {
  return (
    <span className={`tn-maybe ${className}`} data-count={teams.length || undefined} aria-hidden="true">
      {teams.map((team) => (
        <StreamImage
          key={team.teamId}
          className="tn-maybe-logo"
          src={team.logoUrl}
          darkSrc={team.logoDarkUrl}
          logo
          name={team.name}
        />
      ))}
    </span>
  )
}
