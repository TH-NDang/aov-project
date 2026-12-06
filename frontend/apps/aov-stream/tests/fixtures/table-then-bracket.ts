import type { CompetitionView } from "@aov/community-contracts"
import { competition, loserOf, on, stage, winnerOf, type TestMatch } from "./competition.ts"

/** Eight teams in a final table that ranks them A to H, and the matches it counts. */
export const ranked = ["a", "b", "c", "d", "e", "f", "g", "h"]
export const tableMatches: TestMatch[] = ranked.slice(1).map((team, index) => ({
  key: `rr${index}`,
  a: ranked[index]!,
  b: team,
  score: [2, 1],
  scheduledAt: on(1),
}))
export const finalTable = [
  {
    stageCode: "RR",
    complete: true,
    rows: ranked.map((teamId, index) => ({
      teamId,
      rank: index + 1,
      played: 1,
      won: 0,
      lost: 0,
      gameWins: 0,
      gameLosses: 0,
      points: 0,
      tied: false,
    })),
  },
] as CompetitionView["content"]["standings"]

/**
 * A finished competition of eight teams: a table A to H, then a double elimination of its first six. B wins it, C is
 * second, A third and F fourth; D and E go out together in the first round of the lower bracket, E's match last. While
 * it runs, the matches named `open` have no result yet.
 */
export const tableThenBracket = ({ status = "FINISHED", open = [] as string[] } = {}) => {
  const po = ({ score, ...match }: TestMatch): TestMatch => ({
    stageCode: "PO",
    bestOf: 7,
    ...match,
    ...(open.includes(match.key) ? {} : { score }),
  })
  const bracket: TestMatch[] = [
    po({ key: "usf1", a: "a", b: "c", score: [4, 2], scheduledAt: on(10) }),
    po({ key: "usf2", a: "b", b: "d", score: [4, 1], scheduledAt: on(10) }),
    po({ key: "lr1", a: loserOf("usf1"), b: "e", round: 2, score: [4, 1], scheduledAt: "2026-11-11T09:00:00Z" }),
    po({ key: "lr2", a: loserOf("usf2"), b: "f", round: 2, score: [3, 4], scheduledAt: "2026-11-11T05:00:00Z" }),
    po({ key: "uf", a: winnerOf("usf1"), b: winnerOf("usf2"), round: 2, score: [3, 4], scheduledAt: on(12) }),
    po({ key: "lsf", a: winnerOf("lr1"), b: winnerOf("lr2"), round: 3, score: [4, 3], scheduledAt: on(12) }),
    po({ key: "lf", a: loserOf("uf"), b: winnerOf("lsf"), round: 4, score: [2, 4], scheduledAt: on(13) }),
    po({ key: "gf", a: winnerOf("uf"), b: winnerOf("lf"), round: 5, score: [4, 2], scheduledAt: on(14) }),
  ]
  return competition([...tableMatches, ...bracket], {
    stages: [stage("RR", { format: "ROUND_ROBIN" }), stage("PO", { format: "DOUBLE_ELIMINATION", bestOf: 7 })],
    standings: finalTable,
    tournament: { status },
  })
}
