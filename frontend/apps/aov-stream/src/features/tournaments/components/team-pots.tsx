import type { CompetitionView } from "@aov/community-contracts"
import { useStreamLocale } from "../../../components/stream-locale"
import { TeamTag } from "./team-tag"
import "./team-pots.css"

/** The draw pots of a competition, such as "Pool 1" of the stronger teams, each with its teams and where they came from. */
export function TeamPots({ view }: { view: CompetitionView }) {
  const { text } = useStreamLocale()
  const pots = new Map<number, { teamId: string; via?: string | null }[]>()
  for (const entrant of view.content.plan.entrants) {
    if (entrant.pool == null || entrant.status === "WITHDRAWN") continue
    pots.set(entrant.pool, [...(pots.get(entrant.pool) ?? []), entrant])
  }
  if (!pots.size) return null
  return (
    <div className="tn-pots">
      {[...pots]
        .sort(([x], [y]) => x - y)
        .map(([pot, teams]) => (
          <section key={pot} data-pot={Math.min(pot, 4)} aria-label={text(`Nhóm ${pot}`, `Pool ${pot}`)}>
            <header>
              <small>{text("Nhóm", "Pool")}</small>
              <strong>{pot}</strong>
            </header>
            <ul>
              {teams.map(({ teamId, via }) => (
                <li key={teamId}>
                  <TeamTag view={view} id={teamId} />
                  {via && <small>{via}</small>}
                </li>
              ))}
            </ul>
          </section>
        ))}
    </div>
  )
}
