import type { DocumentView, TournamentContent } from "@aov/community-contracts"
import { playerName } from "@aov/ui/lib/player-name"
import { TournamentAwards } from "@/features/esports/components/tournament-awards"
import { FinalPlaces } from "./final-places"
import type { FinalOutcome } from "./final-state"
import type { Workspace } from "./parts"

/** The result and the final places, checked against the matches, then the awards. */
export function FinalStep({
  ws,
  tournament,
  outcome,
}: {
  ws: Workspace
  /** The tournament record, which the final table is written to; absent while it loads. */
  tournament?: DocumentView<TournamentContent>
  outcome: FinalOutcome
}) {
  const { entry } = ws
  const content = tournament?.content ?? entry.content.tournament
  return (
    <div className="space-y-6">
      <FinalPlaces ws={ws} tournament={tournament} content={content} outcome={outcome} />
      <div className="@container">
        <TournamentAwards
          content={content}
          team={(id) => ws.team(id)}
          player={(id) => {
            const known = entry.content.players[id]
            return known && { name: playerName(known.nickname), photoUrl: known.photoUrl }
          }}
        />
      </div>
    </div>
  )
}
