import type { ReactNode } from "react"
import { StreamImage } from "../../../components/stream-image"
import { teamsDown } from "../../../lib/watch-place"
import type { Chapter, WatchMatch } from "../../../lib/watch-types"
import { shortName } from "../../../lib/watch-words"
import "./watch-staff-heads.css"

/**
 * The heads of the two lanes of a staff: whose lane is above the line, the blue side's, and whose below it. A wide staff
 * names the teams in the colour of their side; a phone's has room for their logos alone, ringed in that colour.
 */
export function StaffHeads({
  match,
  chapter,
  names,
}: {
  match: WatchMatch
  chapter: Chapter
  names: boolean
}): ReactNode {
  return (
    <span className="tn-watch-staff-heads" data-names={names || undefined} aria-hidden="true">
      {teamsDown(chapter).map((team) => {
        const { logoUrl, logoDarkUrl } = match.teams[team]
        const name = shortName(match, team)
        return (
          <span key={team} data-side={chapter.sides[team] || undefined}>
            <span className="tn-watch-staff-badge">
              <StreamImage src={logoUrl} darkSrc={logoDarkUrl} logo name={name} />
            </span>
            {names && <b>{name}</b>}
          </span>
        )
      })}
    </span>
  )
}
