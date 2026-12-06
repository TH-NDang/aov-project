import { unbroken } from "../lib/tournament-model"
import "./team-name.css"

/**
 * A team's name with a longer form for wide screens and a shorter one for phones, where the two differ: a phone reads
 * teams by their short names, as the scenes of the game and the brackets of the scene write them.
 */
export function TeamName({ wide, compact }: { wide: string; compact: string }) {
  if (wide === compact) return <>{unbroken(wide)}</>
  return (
    <>
      <span className="team-name-wide">{unbroken(wide)}</span>
      <span className="team-name-compact">{unbroken(compact)}</span>
    </>
  )
}
