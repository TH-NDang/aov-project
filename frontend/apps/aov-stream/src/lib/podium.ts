import type { CompetitionView } from "@aov/community-contracts"
import { bracketTeams, teamJourney } from "./bracket-journey.ts"
import { stageDrawing } from "./bracket-rounds.ts"
import { competitionChampion, finalTable, type Champion, type ChampionTeam } from "./champion-model.ts"
import { playedOrder } from "./competition-model.ts"
import type { CompetitionMatch } from "./match-model.ts"

/** A team on the podium under the champion: its place, and the match it went out in where the bracket shows it. */
export type PodiumPlace = { place: number; team: ChampionTeam; out: CompetitionMatch | null }

/** The places under the champion that the final table gives, up to the fourth. */
function tablePlaces(view: CompetitionView): PodiumPlace[] {
  return finalTable(view)
    .map(({ place, team }) => ({ place: Number.parseInt(place, 10), team, out: null }))
    .filter(({ place }) => place >= 2 && place <= 4)
}

/**
 * The third and the fourth place as the last bracket of a competition tells them: the teams that went out last, as
 * long as no other team went out in the same round, where nothing tells them apart. A bracket with a match for a
 * place leaves them to the final table.
 */
function bracketPlaces(view: CompetitionView, won: Champion): PodiumPlace[] {
  const { plan, teams } = view.content
  const played = plan.stages.filter((stage) => plan.matches.some((match) => match.stageCode === stage.code))
  const last = playedOrder(played, plan.matches).at(-1)
  if (!last || last.format === "ROUND_ROBIN") return []
  const layout = stageDrawing(view, last)
  if (layout.nodes.some(({ lane }) => lane === "place")) return []
  const order = bracketTeams(layout)
  if (order[0] !== won.winner.id || order[1] !== won.runnerUp?.id) return []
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
