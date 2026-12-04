import type { CompetitionView } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { TeamTag } from "./team-tag"
import "./team-pots.css"

/** The draw pots of a competition in order, each with the teams in it; withdrawn teams are left out. */
function potsOf(view: CompetitionView) {
  const pots = new Map<number, string[]>()
  for (const entrant of view.content.plan.entrants) {
    if (entrant.pool == null || entrant.status === "WITHDRAWN") continue
    pots.set(entrant.pool, [...(pots.get(entrant.pool) ?? []), entrant.teamId])
  }
  return [...pots].sort(([x], [y]) => x - y)
}

export const hasPots = (view: CompetitionView) => view.content.plan.entrants.some((entrant) => entrant.pool != null)

/**
 * The pots the teams were drawn from, such as "Pool 1" of the stronger teams: the first in gold, the next in silver
 * and bronze, each a grid of the teams' logos and short names.
 */
export function TeamPots({ view }: { view: CompetitionView }) {
  const { text } = useStreamLocale()
  const pots = potsOf(view)
  if (!pots.length) return null
  return (
    <div className="tn-pots">
      {pots.map(([pot, teams]) => (
        <section key={pot} data-pot={Math.min(pot, 4)} aria-label={text(`Nhóm ${pot}`, `Pool ${pot}`)}>
          <header>
            <strong>{text(`Nhóm ${pot}`, `Pool ${pot}`)}</strong>
            <small>{text(`${teams.length} đội`, `${teams.length} teams`)}</small>
          </header>
          <ul>
            {teams.map((teamId) => (
              <li key={teamId}>
                <TeamTag view={view} id={teamId} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
