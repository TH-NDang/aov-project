import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { bracketResult, type BracketNode } from "./bracket-model.ts"
import { stageDrawing } from "./bracket-rounds.ts"
import { competitionStatus } from "./competition-model.ts"
import { competitionMatches } from "./match-model.ts"
import { drawnAsBracket, finishPlaces, finishRanges, playedStages, teamEnds } from "./podium.ts"
import { recordBoard } from "./record-board.ts"
import { tableOver } from "./standings-model.ts"

/**
 * One way out of a stage: the teams that went out by it so far and how many will, null while that is not known. Teams
 * out by one way share their places, the lowest of those left, unless `ranked` sets them in order, the one below
 * first, as a match for third place does.
 */
type Exit = { teams: string[]; size: number | null; ranked?: boolean }

/** What a stage settles: its ways out, those taken first first, and whether it is known how many teams go out of it. */
type Settled = { exits: Exit[]; done: boolean }

/** The loser of a decided bracket match, else null. */
const loserOf = (node: BracketNode) => (node.winner ? bracketResult(node.entry).loser || null : null)

/**
 * The ways out of a bracket: the losers of a single-elimination round and of the lower lane of a double one go out
 * together, round by round; the semifinals of a bracket with a match for third place send their losers to it, which
 * places them both. A bracket with other matches for places, or ending in more than one match, as a qualifier does,
 * settles nothing before the end.
 */
function bracketExits(view: CompetitionView, stage: CompetitionStage): Settled | null {
  const layout = stageDrawing(view, stage)
  const places = layout.nodes.filter((node) => node.lane === "place")
  const third = places.find((node) => node.round.left === 0)
  const ends = layout.nodes.filter((node) => node.lane !== "place" && !layout.links.some((link) => link.from === node))
  if (places.length > (third ? 1 : 0) || ends.length !== 1) return null
  const out = layout.nodes.filter(
    (node) =>
      node.lane === "lower" || (node.lane === "rounds" && node.round.left > 0 && !(third && node.round.left === 1)),
  )
  const columns = [...new Set(out.map((node) => node.played))].sort((a, b) => a - b)
  const exits: Exit[] = columns.map((column) => {
    const nodes = out.filter((node) => node.played === column)
    return { teams: nodes.map(loserOf).filter((team) => team != null), size: nodes.length }
  })
  if (third) {
    const loser = loserOf(third)
    exits.push({ teams: loser ? [loser, third.winner!] : [], size: 2, ranked: true })
  }
  // Each round puts out as many teams as it has matches, so its places are known before it is played.
  return { exits, done: true }
}

/**
 * The ways out of a stage played on records, as a Swiss stage is: each losing record, the fewest wins first, whose
 * number of teams is known once the round that ends it is over for every team.
 */
function recordExits(view: CompetitionView, stage: CompetitionStage, now: number): Settled | null {
  const board = recordBoard(view, stage, now)
  if (!board) return null
  const exits = board.lanes
    .filter((lane) => lane.ends === "OUT")
    .sort((a, b) => a.won - b.won)
    .map((lane) => ({
      teams: lane.teams.map(({ id }) => id),
      size: board.done >= board.need + lane.won ? lane.teams.length : null,
    }))
  return { exits, done: board.done >= board.rounds }
}

/** The ways out of a table once it is final: each place its zones put out, the lowest first, shared by its groups. */
function tableExits(view: CompetitionView, stage: CompetitionStage, now: number): Settled {
  const table = view.content.standings.find((item) => item.stageCode === stage.code)
  if (!table || !tableOver(view, table)) return { exits: [], done: false }
  const ranks = new Map<number, string[]>()
  for (const [id, end] of teamEnds(view, now))
    if (end.stage.code === stage.code && end.ends === "out" && end.rank != null)
      ranks.set(end.rank, [...(ranks.get(end.rank) ?? []), id])
  const exits = [...ranks].sort(([a], [b]) => b - a).map(([, teams]) => ({ teams, size: teams.length }))
  return { exits, done: true }
}

/**
 * The places a competition has settled so far. Once it is over, every team's, as `finishRanges` tells them, and for a
 * team it leaves out, as one put out by a Swiss record is when no final table was stored, the place its way out gave.
 * While it runs, those its final table or its podium tells, and those of the teams already out: the lowest places go
 * to the teams out first, stage by stage, and teams out the same way share theirs, as "5–6", as soon as it is known how
 * many go out before them and with them, which nothing still to play can change.
 */
export function settledPlaces(view: CompetitionView, now = Date.now()): Map<string, string> {
  if (competitionStatus(view.content, now) !== "FINISHED") return exitPlaces(view, now)
  const places = finishRanges(view, now)
  for (const [id, place] of exitPlaces(view, now)) if (!places.has(id)) places.set(id, place)
  return places
}

/** The places of the podium or final table, then of the teams out, stage by stage, as far as they are known. */
function exitPlaces(view: CompetitionView, now: number): Map<string, string> {
  const places = finishPlaces(view)
  const teams = new Set(view.content.plan.entrants.map(({ teamId }) => teamId))
  for (const { match, result } of competitionMatches([view]))
    for (const id of [result?.teamAId || match.a.teamId, result?.teamBId || match.b.teamId]) if (id) teams.add(id)
  let low = teams.size
  for (const stage of playedStages(view)) {
    const settled = drawnAsBracket(view, stage)
      ? bracketExits(view, stage)
      : (recordExits(view, stage, now) ?? tableExits(view, stage, now))
    if (!settled) break
    for (const { teams: out, size, ranked } of settled.exits) {
      if (size == null) return places
      const high = low - size + 1
      out.forEach((id, index) => {
        if (!places.has(id))
          places.set(id, ranked ? String(low - index) : high === low ? String(low) : `${high}–${low}`)
      })
      low -= size
    }
    if (!settled.done) break
  }
  return places
}
