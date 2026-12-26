import { playedOrder } from "@aov/community-contracts/match-honours"
import { matchWinner } from "./competition-model.ts"
import { matchSeriesId, type CompetitionMatch } from "./match-model.ts"
import { meetings, teamForm, teamRecord, type FormMark, type TeamRecord } from "./standings-model.ts"

const startOf = ({ match }: CompetitionMatch) => {
  const at = Date.parse(match.scheduledAt || "")
  return Number.isNaN(at) ? null : at
}

/**
 * The matches of a competition decided before one of its matches began: by their times, else by the order its stages
 * were played in. A match without a time in the same stage is placed before only one yet to be played, without a time
 * itself. Nothing played later counts, so a page tells no result its video has yet to show.
 */
export function matchesBefore(entry: CompetitionMatch, entries: CompetitionMatch[]): CompetitionMatch[] {
  const { plan } = entry.competition.content
  const order = playedOrder(plan.stages, plan.matches).map((stage) => stage.code)
  const stageAt = ({ match }: CompetitionMatch) => order.indexOf(match.stageCode)
  const mine = startOf(entry)
  const open = mine == null && matchWinner(entry) == null
  return entries.filter((other) => {
    if (other.match.key === entry.match.key || matchWinner(other) == null) return false
    const theirs = startOf(other)
    if (mine != null && theirs != null) return theirs < mine
    if (stageAt(other) !== stageAt(entry)) return stageAt(other) < stageAt(entry)
    return open
  })
}

export type SideBefore = {
  record: TeamRecord
  /** The latest matches, newest first. */
  latest: FormMark[]
  /** The results alike at the end of its matches: so many won in a row when positive, lost when negative. */
  streak: number
}

/** What a team had done over the matches before: its record, its latest `size` matches and the run it was on. */
export function sideBefore(before: CompetitionMatch[], teamId: string, size: number): SideBefore {
  const all = teamForm(before, teamId, Infinity).reverse()
  const run = all.findIndex((mark) => mark.won !== all[0]!.won)
  const length = run < 0 ? all.length : run
  return {
    record: teamRecord(before, teamId),
    latest: all.slice(0, size),
    streak: !all.length ? 0 : all[0]!.won ? length : -length,
  }
}

/** The meetings of two teams before, newest first, each with whether the first of them won it. */
export function meetingsBefore(before: CompetitionMatch[], one: string, other: string) {
  return meetings(before, one, other).map((entry) => {
    const winner = matchWinner(entry)
    const first = (entry.result?.teamAId || entry.match.a.teamId) === one ? "a" : "b"
    return { entry, won: winner === first }
  })
}

/** The games of a competition that were played in the given matches. */
export function gamesOf<Game extends { seriesId: string }>(games: Game[], entries: CompetitionMatch[]): Game[] {
  const series = new Set(entries.map(matchSeriesId))
  return games.filter((game) => series.has(game.seriesId))
}
