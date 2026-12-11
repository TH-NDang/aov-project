import type { PlannedMatch } from "@aov/community-contracts"
import { TeamName } from "../peek/competitor-peek"
import { slotText } from "../workspace/model"
import type { Workspace } from "../workspace/parts"

export function sideName(ws: Workspace, match: PlannedMatch, which: "a" | "b") {
  const row = ws.resolved.get(match.key)
  const id = which === "a" ? row?.teamAId : row?.teamBId
  return id ? ws.team(id).name : slotText(match[which], ws.plan, ws.teams)
}

/** A side's name on the page: a team's opens its card, a side not known yet reads as the rule that fills it. */
export function SideName({ ws, match, which }: { ws: Workspace; match: PlannedMatch; which: "a" | "b" }) {
  const row = ws.resolved.get(match.key)
  const id = which === "a" ? row?.teamAId : row?.teamBId
  return id ? <TeamName id={id} /> : <>{slotText(match[which], ws.plan, ws.teams)}</>
}
