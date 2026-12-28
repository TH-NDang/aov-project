import type { CompetitionStage, CompetitionView } from "@aov/community-contracts"
import { playedOrder } from "@aov/community-contracts/match-honours"
import { bracketTeams, journeyEnd, teamJourney } from "./bracket-journey.ts"
import { bracketResult, type BracketLayout, type BracketRound } from "./bracket-model.ts"
import { stageDrawing } from "./bracket-rounds.ts"
import { competitionChampion, finalTable, type Champion, type ChampionTeam } from "./champion-model.ts"
import { competitionStatus, isDrawnAsBracket } from "./competition-model.ts"
import { competitionMatches, type CompetitionMatch } from "./match-model.ts"
import { placeZones } from "./place-zones.ts"
import { recordBoard } from "./record-board.ts"
import { standingGroups, tableOver, teamRecord, type TeamRecord } from "./standings-model.ts"

type Table = CompetitionView["content"]["standings"][number]

/** A team on the podium under the champion: its place, and the match it went out in where the bracket shows it. */
export type PodiumPlace = { place: number; team: ChampionTeam; out: CompetitionMatch | null }

/** The places under the champion that the final table gives, up to the fourth. */
function tablePlaces(view: CompetitionView): PodiumPlace[] {
  return finalTable(view)
    .map(({ place, team }) => ({ place: Number.parseInt(place, 10), team, out: null }))
    .filter(({ place }) => place >= 2 && place <= 4)
}

/**
 * The third and the fourth place as a bracket's match for the third place tells them, once it is decided: its winner
 * third, its loser fourth.
 */
function thirdPlaceMatch(view: CompetitionView, layout: BracketLayout): PodiumPlace[] {
  const node = layout.nodes.find(({ lane, round }) => lane === "place" && round.left === 0)
  if (!node) return []
  const { winner, loser } = bracketResult(node.entry)
  const [third, fourth] = [winner, loser].map((id) => (id ? view.content.teams[id] : undefined))
  if (!winner || !loser || !third || !fourth) return []
  return [
    { place: 3, team: { ...third, id: winner }, out: null },
    { place: 4, team: { ...fourth, id: loser }, out: node.entry },
  ]
}

/**
 * The third and the fourth place as the last bracket of a competition tells them: the two teams of its match for the
 * third place, or else the teams that went out last, as long as no other team went out in the same round, where nothing
 * tells them apart. Other matches for a place leave them to the final table.
 */
function bracketPlaces(view: CompetitionView, won: Champion): PodiumPlace[] {
  const { plan, teams } = view.content
  const played = plan.stages.filter((stage) => plan.matches.some((match) => match.stageCode === stage.code))
  const last = playedOrder(played, plan.matches).at(-1)
  if (!last || last.format === "ROUND_ROBIN") return []
  const layout = stageDrawing(view, last)
  const order = bracketTeams(layout)
  if (order[0] !== won.winner.id || order[1] !== won.runnerUp?.id) return []
  if (layout.nodes.some(({ lane }) => lane === "place")) return thirdPlaceMatch(view, layout)
  const outIn = (id: string | undefined) => (id ? teamJourney(layout, id).at(-1)?.node : undefined)
  const places: PodiumPlace[] = []
  for (const index of [2, 3]) {
    const [id, after] = [order[index], order[index + 1]]
    const node = outIn(id)
    const team = id ? teams[id] : undefined
    if (!id || !node || !team || (after && outIn(after)?.played === node.played)) break
    places.push({ place: index + 1, team: { ...team, id }, out: node.entry })
  }
  return places
}

/**
 * The podium of a finished competition: its champion, then the runner-up and the third and fourth places where the
 * final table or the last bracket tells them. Nothing without a champion.
 */
export function competitionPodium(view: CompetitionView): { champion: Champion; places: PodiumPlace[] } | null {
  const champion = competitionChampion(view)
  if (!champion) return null
  const table = tablePlaces(view)
  if (table.length) return { champion, places: table }
  const second = champion.runnerUp ? [{ place: 2, team: champion.runnerUp, out: null }] : []
  return { champion, places: [...second, ...(second.length ? bracketPlaces(view, champion) : [])] }
}

/**
 * The first three of a finished competition for a line with little room: a place that teams share is told whole or not
 * at all, so there may be four, never more.
 */
export function firstThree(view: CompetitionView): { place: number; team: ChampionTeam }[] {
  const podium = competitionPodium(view)
  if (!podium) return []
  const all = [{ place: 1, team: podium.champion.winner }, ...podium.places]
  const upTo = (last: number) => all.filter(({ place }) => place <= last)
  return upTo([3, 2, 1].find((last) => upTo(last).length <= 4) ?? 1)
}

/**
 * The place each team of a finished competition took, where its final table or its podium tells it, as the table
 * writes it, such as "5–6". Teams neither tells are left out.
 */
export function finishPlaces(view: CompetitionView): Map<string, string> {
  const places = new Map<string, string>()
  for (const { place, team } of finalTable(view))
    if (team.id && !places.has(team.id) && Number.isFinite(Number.parseInt(place, 10))) places.set(team.id, place)
  const podium = competitionPodium(view)
  if (!podium) return places
  const { champion, places: under } = podium
  if (champion.winner.id && !places.has(champion.winner.id)) places.set(champion.winner.id, "1")
  for (const { place, team } of under) if (team.id && !places.has(team.id)) places.set(team.id, String(place))
  return places
}

/** The stages of a competition that have matches, in the order they are played. */
export function playedStages(view: CompetitionView): CompetitionStage[] {
  const { plan } = view.content
  const played = plan.stages.filter((stage) => plan.matches.some((match) => match.stageCode === stage.code))
  return playedOrder(played, plan.matches)
}

/** Whether a stage is drawn as a bracket: an elimination, or a stage whose matches name the ones they come from. */
export const drawnAsBracket = (view: CompetitionView, stage: CompetitionStage) =>
  isDrawnAsBracket(view.content.plan, stage)

/** The teams with a match in a stage. */
export function stageTeams(view: CompetitionView, stage: CompetitionStage): string[] {
  return competitionMatches([view])
    .filter(({ match }) => match.stageCode === stage.code)
    .flatMap(({ match, result }) => [result?.teamAId || match.a.teamId, result?.teamBId || match.b.teamId])
    .filter((team) => team != null)
}

/**
 * Where a stage left a team: sent on, or out of it with the bracket match it lost last, or with its place in the
 * stage's table.
 */
export type TeamEnd = {
  stage: CompetitionStage
  ends: "through" | "out"
  /** The bracket match it went out in. */
  out: CompetitionMatch | null
  /** The round of that match, where the bracket ties its matches into rounds. */
  round: BracketRound | null
  /** Its place in the stage's table, where it went out of a table. */
  rank: number | null
}

/** Out of a stage's table, at its place there. */
const outOfTable = (stage: CompetitionStage, rank: number): TeamEnd => ({
  stage,
  ends: "out",
  out: null,
  round: null,
  rank,
})

/**
 * The teams a final table puts out while the competition runs: those whose place the table's own zones call out, as the
 * table shows them. Places a later stage still waits for keep their teams, and while it has a side no seed speaks for,
 * nobody is out.
 */
function outOfFinalTable(view: CompetitionView, stage: CompetitionStage, table: Table): Map<string, TeamEnd> {
  const out = new Map<string, TeamEnd>()
  if (!tableOver(view, table)) return out
  const groups = standingGroups(view, table)
  for (const { rows } of groups) {
    const { zones, ways } = placeZones(view, stage, rows, true, groups.length === 1)
    rows.forEach((row, index) => {
      const way = ways.get(row.teamId) ?? zones.find(({ from, to }) => from <= index + 1 && index + 1 <= to)?.way
      if (way?.kind === "OUT") out.set(row.teamId, outOfTable(stage, row.rank))
    })
  }
  return out
}

/**
 * Where the stages of a competition have left each team so far, the latest stage that settled it winning: out of a
 * bracket in the match it lost last; through or out of a stage played on records, as a Swiss stage is; and out of a
 * table at its place there: once the competition is over, when it went on to no later stage, and before that, once
 * the table is final and its zones put the place out. Teams no stage has settled yet are left out, and so are the two
 * finalists, whom the podium names.
 */
export function teamEnds(view: CompetitionView, now = Date.now()): Map<string, TeamEnd> {
  const ends = new Map<string, TeamEnd>()
  const stages = playedStages(view)
  const over = competitionStatus(view.content, now) === "FINISHED"
  stages.forEach((stage, index) => {
    if (drawnAsBracket(view, stage)) {
      const layout = stageDrawing(view, stage)
      for (const id of bracketTeams(layout)) {
        const stops = teamJourney(layout, id)
        const end = journeyEnd(layout, stops)
        const { entry, round } = stops.at(-1)!.node
        if (end === "out")
          ends.set(id, { stage, ends: "out", out: entry, round: layout.links.length ? round : null, rank: null })
        else if (end !== "open") ends.delete(id)
      }
      return
    }
    const board = recordBoard(view, stage, now)
    if (board) {
      for (const lane of board.lanes)
        for (const { id } of lane.ends ? lane.teams : [])
          ends.set(id, { stage, ends: lane.ends === "ON" ? "through" : "out", out: null, round: null, rank: null })
      return
    }
    const table = view.content.standings.find((item) => item.stageCode === stage.code)
    if (!table) return
    if (!over) {
      for (const [id, end] of outOfFinalTable(view, stage, table)) ends.set(id, end)
      return
    }
    const later = new Set(stages.slice(index + 1).flatMap((next) => stageTeams(view, next)))
    for (const { rows } of standingGroups(view, table))
      for (const row of rows) if (!later.has(row.teamId)) ends.set(row.teamId, outOfTable(stage, row.rank))
  })
  return ends
}

/** How far each team of a bracket went, in tiers from the champion's, 0: teams out in the same round share one. */
function bracketReach(layout: BracketLayout): Map<string, number> {
  const reach = new Map<string, number>()
  let tier = -1
  let before = ""
  for (const id of bracketTeams(layout)) {
    const stops = teamJourney(layout, id)
    const at = `${journeyEnd(layout, stops)}:${stops.at(-1)?.node.played}`
    if (at !== before) tier += 1
    before = at
    reach.set(id, tier)
  }
  return reach
}

/**
 * The order the teams of a finished competition finished in, to sort their ids with: the places its final table or
 * podium gives first; then the teams that reached the last bracket, those that went out later first and, of those out
 * in the same round, the one placed higher in the table before it; then the others by their place in the last table
 * they played; then by the matches they won, and lost.
 */
export function finishOrder(view: CompetitionView, places = finishPlaces(view)): (a: string, b: string) => number {
  const stages = playedStages(view)
  const bracket = stages.filter((stage) => drawnAsBracket(view, stage)).at(-1)
  const reach = bracket ? bracketReach(stageDrawing(view, bracket)) : new Map<string, number>()
  const ranks = new Map<string, number>()
  for (const stage of stages) {
    const table = view.content.standings.find((item) => item.stageCode === stage.code)
    for (const { rows } of table ? standingGroups(view, table) : [])
      for (const row of rows) ranks.set(row.teamId, row.rank)
  }
  const entries = competitionMatches([view])
  const records = new Map<string, TeamRecord>()
  const record = (id: string) => records.get(id) ?? records.set(id, teamRecord(entries, id)).get(id)!
  const placeOf = (id: string) => Number.parseInt(places.get(id) ?? "", 10) || Infinity
  // Two teams neither of which has a key compare as NaN, which falls through to the next key.
  return (a, b) =>
    placeOf(a) - placeOf(b) ||
    (reach.get(a) ?? Infinity) - (reach.get(b) ?? Infinity) ||
    (ranks.get(a) ?? Infinity) - (ranks.get(b) ?? Infinity) ||
    record(b).won - record(a).won ||
    record(a).lost - record(b).lost
}

/**
 * The place every team of a finished competition took, as `finishPlaces` tells it, else as the results do: teams that
 * went out of the last bracket in the same round share their places, as "5–6", and the others take the places their
 * ranks in the last table they played give them, those that played a later stage first; teams of the same rank there,
 * as in two groups, share theirs. Before the end, only the places told.
 */
export function finishRanges(view: CompetitionView, now = Date.now()): Map<string, string> {
  const places = finishPlaces(view)
  if (competitionStatus(view.content, now) !== "FINISHED") return places
  const stages = playedStages(view)
  const bracket = stages.filter((stage) => drawnAsBracket(view, stage)).at(-1)
  const reach = bracket ? bracketReach(stageDrawing(view, bracket)) : new Map<string, number>()
  // How many stages from the end a team played its last table in, and its rank there.
  const last = new Map<string, { from: number; rank: number }>()
  stages.forEach((stage, index) => {
    const table = view.content.standings.find((item) => item.stageCode === stage.code)
    for (const { rows } of table ? standingGroups(view, table) : [])
      for (const row of rows) last.set(row.teamId, { from: stages.length - index, rank: row.rank })
  })
  // Teams that share a key share a place; a team neither a bracket nor a table placed has none.
  const key = (id: string) =>
    reach.has(id) ? `bracket:${reach.get(id)}` : last.has(id) ? `${last.get(id)!.from}:${last.get(id)!.rank}` : null
  const placeOf = (id: string) => Number.parseInt(places.get(id) ?? "", 10) || Infinity
  const order = finishOrder(view, places)
  // Infinity less Infinity is NaN, which falls through to the next key.
  const teams = [...new Set([...places.keys(), ...reach.keys(), ...last.keys()])].sort(
    (a, b) =>
      placeOf(a) - placeOf(b) ||
      (reach.get(a) ?? Infinity) - (reach.get(b) ?? Infinity) ||
      (last.get(a)?.from ?? Infinity) - (last.get(b)?.from ?? Infinity) ||
      (last.get(a)?.rank ?? Infinity) - (last.get(b)?.rank ?? Infinity) ||
      order(a, b),
  )
  let at = 1
  for (let index = 0; index < teams.length;) {
    const shared = key(teams[index]!)
    let end = index + 1
    while (shared != null && end < teams.length && key(teams[end]!) === shared) end += 1
    for (const id of teams.slice(index, end))
      if (!places.has(id)) places.set(id, end - index > 1 ? `${at}–${at + end - index - 1}` : String(at))
    at += end - index
    index = end
  }
  return places
}
