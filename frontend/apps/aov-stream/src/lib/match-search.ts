import type { CompetitionView, TeamContent } from "@aov/community-contracts"
import { matchUnderway } from "./competition-model.ts"
import { competitionMatches, matchState, type CompetitionMatch } from "./match-model.ts"
import { matchRank, NO_MATCH, type MatchRank } from "./search-model.ts"

/** The two teams of a search for their matches: "sgp vs fl", "SGP vs. FL", "sgp v fl" or "sgp - fl". */
export function versusSearch(search: string): [string, string] | null {
  const found = /^(.+?)\s+(?:vs\.?|v\.?|-|–|—)\s+(.+)$/iu.exec(search.trim())
  if (!found) return null
  const [a, b] = [found[1]!.trim(), found[2]!.trim()]
  return a && b ? [a, b] : null
}

/** Every name a team is searched by: its name, short name, code and aliases. */
const teamNames = (team: TeamContent | undefined) =>
  team ? [team.name, team.shortName, team.code, ...(team.aliases ?? [])] : []

/** How well the two teams of a match answer the two of a search, in either order. */
function pairRank(entry: CompetitionMatch, [a, b]: [string, string]): MatchRank {
  const { teams } = entry.competition.content
  const sides = [entry.result?.teamAId || entry.match.a.teamId, entry.result?.teamBId || entry.match.b.teamId].map(
    (id) => teamNames(id ? teams[id] : undefined),
  ) as [string[], string[]]
  const pair = (first: string, second: string) =>
    Math.max(matchRank(sides[0], first), matchRank(sides[1], second)) as MatchRank
  return Math.min(pair(a, b), pair(b, a)) as MatchRank
}

const startOf = (entry: CompetitionMatch) => Date.parse(entry.match.scheduledAt || "")

/** Where a match stands for a reader looking for it: under way, still to come (soonest first), or played (newest first). */
function standing(entry: CompetitionMatch, now: number) {
  if (matchUnderway(entry, now)) return 0
  return matchState(entry, now) === "UPCOMING" || matchState(entry, now) === "UNSCHEDULED" ? 1 : 2
}

/**
 * The matches of published competitions between the two teams of a search, accents and order aside: the closest names
 * first, then what is on now, then what comes next, soonest first, then what was played, newest first.
 */
export function matchesBetween(catalog: CompetitionView[], teams: [string, string], now = Date.now()) {
  return competitionMatches(catalog)
    .map((entry) => ({ entry, rank: pairRank(entry, teams), standing: standing(entry, now), at: startOf(entry) }))
    .filter(({ rank }) => rank < NO_MATCH)
    .sort((a, b) => {
      const time = (Number.isNaN(a.at) ? Infinity : a.at) - (Number.isNaN(b.at) ? Infinity : b.at)
      return a.rank - b.rank || a.standing - b.standing || (a.standing === 2 ? -time : time) || 0
    })
    .map(({ entry, rank }) => ({ entry, rank }))
}
