import type { CompetitionView, TeamContent, TournamentPlacement } from "@aov/community-contracts"
import { finalMatchKey, matchHonour, type MatchHonour } from "@aov/community-contracts/match-honours"
import { tournamentPodium } from "@aov/ui/lib/tournament-podium"
import { bracketResult } from "./bracket-model.ts"
import { competitionStatus, matchWinner } from "./competition-model.ts"
import { competitionMatches, type CompetitionMatch } from "./match-model.ts"

export type ChampionTeam = Pick<TeamContent, "name" | "shortName" | "logoUrl" | "logoDarkUrl"> & { id: string | null }
export type Champion = { winner: ChampionTeam; runnerUp: ChampionTeam | null; score: string | null }

/** A team a result names, with its logo and id when the competition knows it. */
function namedTeam(view: CompetitionView, name: string): ChampionTeam {
  const found = Object.entries(view.content.teams).find(([, team]) => team.name === name || team.shortName === name)
  return found ? { ...found[1], id: found[0] } : { name, id: null }
}

function teamById(view: CompetitionView, id: string | null | undefined): ChampionTeam | null {
  const team = id ? view.content.teams[id] : undefined
  return team ? { ...team, id: id! } : null
}

/** The team of a recorded line: by its id, which outlives a change of name, or else by the name on the line. */
const recordedTeam = (view: CompetitionView, { teamId, name }: { teamId?: string | null; name: string }) =>
  teamById(view, teamId) ?? (name ? namedTeam(view, name) : null)

const finals = new WeakMap<CompetitionView["content"], string | null>()

/**
 * The key of a competition's final, the one match that ends the bracket of its last stage, worked out once for each
 * published version of it.
 */
export function competitionFinalKey(view: CompetitionView): string | null {
  const known = finals.get(view.content)
  if (known !== undefined) return known
  const entries = new Map(competitionMatches([view]).map((entry) => [entry.match.key, entry]))
  const key = finalMatchKey(view.content.plan, (match) => bracketResult(entries.get(match.key)!))
  finals.set(view.content, key)
  return key
}

/** What the best player of a whole match is called: Finals MVP in the competition's final, else Player of the Match. */
export const seriesHonour = ({ competition, match }: CompetitionMatch): MatchHonour =>
  matchHonour(match.key, competitionFinalKey(competition), competition.content.tournament.competitionType)

/** The final of a competition once every match of its stage is decided. */
function decidingMatch(view: CompetitionView): CompetitionMatch | null {
  const key = competitionFinalKey(view)
  const entries = competitionMatches([view])
  const final = entries.find((entry) => entry.match.key === key)
  if (!final) return null
  const stage = entries.filter((entry) => entry.match.stageCode === final.match.stageCode)
  return stage.every((entry) => matchWinner(entry) != null) ? final : null
}

/**
 * Who won a competition: the champion of its final table or of its recorded result, or else the winner of the match
 * that ends the bracket of a finished event. A qualifier names no champion that way, since it may send on several.
 */
export function competitionChampion(view: CompetitionView): Champion | null {
  const { tournament } = view.content
  const recorded = tournamentPodium(tournament)
  const first = recorded && recordedTeam(view, recorded.winner)
  if (first)
    return {
      winner: first,
      runnerUp: recorded.runnerUp && recordedTeam(view, recorded.runnerUp),
      score: recorded.score,
    }
  if (competitionStatus(view.content) !== "FINISHED" || tournament.competitionType === "QUALIFIER") return null
  const final = decidingMatch(view)
  if (!final) return null
  const { match, result } = final
  const ids = { a: result?.teamAId || match.a.teamId, b: result?.teamBId || match.b.teamId }
  const won = matchWinner(final)!
  const winner = teamById(view, ids[won])
  if (!winner) return null
  const { scoreA, scoreB } = result!
  return {
    winner,
    runnerUp: teamById(view, ids[won === "a" ? "b" : "a"]),
    score: won === "a" ? `${scoreA}–${scoreB}` : `${scoreB}–${scoreA}`,
  }
}

export type FinalRow = TournamentPlacement & { team: ChampionTeam }

/** The lines of the final table with the team of each; lines that name nobody are left out. */
export function finalTable(view: CompetitionView): FinalRow[] {
  return (view.content.tournament.placements ?? []).flatMap((line) => {
    const team = recordedTeam(view, { teamId: line.teamId, name: line.teamName?.trim() })
    return team ? [{ ...line, team }] : []
  })
}

/** The team that won more of the given competitions than any other, once it won at least two. */
export function mostTitles(views: CompetitionView[]) {
  const titles = new Map<string, { team: ChampionTeam; count: number }>()
  for (const view of views) {
    const team = competitionChampion(view)?.winner
    if (!team) continue
    const key = team.id ?? team.name.toLocaleLowerCase()
    titles.set(key, { team, count: (titles.get(key)?.count ?? 0) + 1 })
  }
  const [first, second] = [...titles.values()].sort((a, b) => b.count - a.count)
  return first && first.count > 1 && first.count > (second?.count ?? 0) ? first : null
}
