import type { CompetitionView } from "@aov/community-contracts"
import type * as Grid from "@aov/community-contracts/bracket-layout"
import { bracketGrid } from "@aov/community-contracts/bracket-layout"
import {
  bracketLaneName,
  bracketRoundName as roundName,
  roundInLane,
  type BracketLane,
  type BracketRound,
} from "@aov/community-contracts/bracket-results"
import { localeText } from "@aov/ui/lib/locale-text"
import { isElimination, matchWinner } from "./competition-model.ts"
import { competitionMatches, type CompetitionMatch } from "./match-model.ts"

export type { BracketRound }

export type BracketNode = Grid.BracketNode<CompetitionMatch>

/** The winner of `from` goes on to `to`. */
export type BracketLink = Grid.BracketLink<CompetitionMatch>

export type BracketLayout = Grid.BracketLayout<CompetitionMatch>

const teamOf = ({ match, result }: CompetitionMatch, side: "a" | "b") =>
  (side === "a" ? result?.teamAId : result?.teamBId) || match[side].teamId || null

/** A match as its bracket is read from it; it is decided once a side has the wins its best of asks for. */
export function bracketResult(entry: CompetitionMatch) {
  const teams = { a: teamOf(entry, "a"), b: teamOf(entry, "b") }
  const won = matchWinner(entry)
  return {
    match: entry.match,
    teamA: teams.a,
    teamB: teams.b,
    winner: won && teams[won],
    loser: won && teams[won === "a" ? "b" : "a"],
  }
}

/**
 * Where every match of an elimination stage stands: its lane, the column of its round and its row, so that a match
 * stands level with the middle of the matches that feed it. Admin draws its brackets from the same grid.
 */
export const bracketLayout = (entries: CompetitionMatch[]): BracketLayout => bracketGrid(entries, bracketResult)

export { roundWeight, type RoundWeight } from "@aov/community-contracts/bracket-layout"

/** A round of a bracket in `locale`. */
export const bracketRoundName = (round: BracketRound, locale = "vi-VN") => roundName(round, localeText(locale))

/** A round in `locale` under the name of its lane, which it leaves out. */
export const laneRoundName = (round: BracketRound, locale = "vi-VN") => roundInLane(round, localeText(locale))

/** A lane of a bracket in `locale`, where it has a name of its own. */
export const laneName = (lane: BracketLane, locale = "vi-VN") => bracketLaneName(lane, localeText(locale))

const layouts = new WeakMap<CompetitionView["content"], Map<string, BracketLayout>>()

/** The bracket of one elimination stage, worked out once for each published version of a competition. */
export function stageBracket(view: CompetitionView, stageCode: string): BracketLayout {
  const known = layouts.get(view.content) ?? new Map<string, BracketLayout>()
  layouts.set(view.content, known)
  const found = known.get(stageCode)
  if (found) return found
  const layout = bracketLayout(competitionMatches([view]).filter((entry) => entry.match.stageCode === stageCode))
  known.set(stageCode, layout)
  return layout
}

/** The round a match stands in, read from the bracket of its stage; null where the stage is no bracket. */
export function bracketRoundOf(entry: CompetitionMatch): BracketRound | null {
  const { plan } = entry.competition.content
  const stage = plan.stages.find((item) => item.code === entry.match.stageCode)
  if (!stage || !isElimination(stage)) return null
  const layout = stageBracket(entry.competition, stage.code)
  // A stage of separate matches has no rounds to name.
  if (!layout.links.length) return null
  return layout.nodes.find((node) => node.entry.match.key === entry.match.key)?.round ?? null
}
