import type { CompetitionView, Lane } from "@aov/community-contracts"
import { playedOrder } from "@aov/community-contracts/match-honours"
import { bracketTeams, journeyEnd, teamJourney } from "./bracket-journey.ts"
import { stageBracket } from "./bracket-model.ts"
import { finalTable } from "./champion-model.ts"
import { isElimination, matchWinner } from "./competition-model.ts"
import { findGames, NOTHING_ASKED } from "./finder-model.ts"
import { foundTally, LENGTHS } from "./found-model.ts"
import type { FeedGame, FeedPeriod, GameFeed } from "./game-feed.ts"
import type { HeroMate, Tally } from "./hero-model.ts"
import { competitionMatches } from "./match-model.ts"
import { standingGroups } from "./standings-model.ts"
import {
  banHabits,
  enoughForTeam,
  matchesWith,
  shownGames,
  teamHeroes,
  type BanHabit,
  type PlayerPool,
  type TeamRecord,
} from "./team-draft-model.ts"
import { LANES } from "./tournament-model.ts"

type Games = Pick<TeamRecord, "games">

/**
 * The teams of the bracket that ends the given stages, the champion first. A bracket that has no champion, because it is
 * still played or only sends teams on, places nobody.
 */
function bracketPlaces(view: CompetitionView, codes: string[]): string[] {
  const { plan } = view.content
  const decided = new Set(
    competitionMatches([view]).flatMap((entry) => (matchWinner(entry) ? [entry.match.stageCode] : [])),
  )
  const last = playedOrder(plan.stages, plan.matches)
    .filter(({ code }) => codes.includes(code) && decided.has(code))
    .at(-1)
  if (!last || !isElimination(last)) return []
  const layout = stageBracket(view, last.code)
  const teams = bracketTeams(layout)
  return teams[0] && journeyEnd(layout, teamJourney(layout, teams[0])) === "champion" ? teams : []
}

/** In how many tables each team played, and its rank in the last of them. */
function tablePlaces(view: CompetitionView, codes: string[]) {
  const { plan, standings } = view.content
  const order = playedOrder(plan.stages, plan.matches).map(({ code }) => code)
  const places = new Map<string, { tables: number; rank: number }>()
  for (const table of standings
    .filter(({ stageCode }) => codes.includes(stageCode))
    .sort((x, y) => order.indexOf(x.stageCode) - order.indexOf(y.stageCode)))
    for (const { rows } of standingGroups(view, table))
      for (const { teamId, rank, played } of rows)
        if (played) places.set(teamId, { tables: (places.get(teamId)?.tables ?? 0) + 1, rank })
  return places
}

/**
 * Teams in the order a competition left them: by its final table, by how far each went in the bracket that ends it, then
 * by the last table each played in. A stage is ordered by itself. Weeks under one patch have no table, so they keep the
 * order given, and so do teams nothing tells apart.
 */
export function clubOrder(view: CompetitionView, records: TeamRecord[], period: FeedPeriod | null): TeamRecord[] {
  if (period?.patch) return records
  const codes = period ? [period.stage.code] : view.content.plan.stages.map(({ code }) => code)
  const final = period ? [] : finalTable(view).map(({ team }) => team.id)
  const bracket = bracketPlaces(view, codes)
  const tables = tablePlaces(view, codes)
  const at = (list: (string | null)[], teamId: string) => {
    const index = list.indexOf(teamId)
    return index < 0 ? list.length : index
  }
  const places = new Map(
    records.map(({ teamId }) => {
      const table = tables.get(teamId)
      return [
        teamId,
        [at(final, teamId), at(bracket, teamId), -(table?.tables ?? 0), table?.rank ?? Number.MAX_SAFE_INTEGER],
      ]
    }),
  )
  return [...records].sort((x, y) => {
    const [first, second] = [places.get(x.teamId)!, places.get(y.teamId)!]
    return first.map((place, index) => place - second[index]!).find((difference) => difference !== 0) ?? 0
  })
}

/** A stage of a season: its games in a row, and how many of them were won and lost. */
export type SeasonStage = { code: string | null; games: number; wins: number; losses: number }

/** The stages a season ran through, in the order it played them, each with its games won and lost. */
export function seasonStages({ games }: Games): SeasonStage[] {
  const stages: SeasonStage[] = []
  games.forEach(({ game, won }, index) => {
    if (index === 0 || games[index - 1]!.game.stage !== game.stage)
      stages.push({ code: game.stage, games: 0, wins: 0, losses: 0 })
    const stage = stages.at(-1)!
    stage.games++
    if (won === true) stage.wins++
    if (won === false) stage.losses++
  })
  return stages
}

/** A stage of a list of seasons, as a column of the list: its code, and the most games any team played in it. */
export type StageColumn = { code: string | null; most: number }

/** What a team won and lost in each stage it played, however its games of a stage were spread over the season. */
export function stageTallies({ games }: Games): Map<string | null, Omit<SeasonStage, "code">> {
  const tallies = new Map<string | null, Omit<SeasonStage, "code">>()
  for (const { game, won } of games) {
    const tally = tallies.get(game.stage) ?? { games: 0, wins: 0, losses: 0 }
    tally.games++
    if (won === true) tally.wins++
    if (won === false) tally.losses++
    tallies.set(game.stage, tally)
  }
  return tallies
}

/**
 * The stages the teams of a list played, in the order of the plan (stages it does not know last), each with the most
 * games one team played in it, so that a column of the list is as wide as its longest season of that stage.
 */
export function stageColumns(records: Games[], order: readonly (string | null)[]): StageColumn[] {
  const most = new Map<string | null, number>()
  for (const record of records)
    for (const [code, { games }] of stageTallies(record)) most.set(code, Math.max(most.get(code) ?? 0, games))
  const rank = (code: string | null) => {
    const at = order.indexOf(code)
    return at < 0 ? order.length : at
  }
  return [...most].map(([code, games]) => ({ code, most: games })).sort((x, y) => rank(x.code) - rank(y.code))
}

/**
 * A match of a season: whom it was against, the games each side won, and how it ended for the team, `null` while
 * nobody knows (a match not finished, or one whose games have no result).
 */
export type SeasonMatch = {
  seriesId: string
  stage: string | null
  otherId: string | null
  wins: number
  losses: number
  won: boolean | null
}

/** The matches of a season in the order they were played, each counted from its games. */
export function seasonMatches({ games }: Games): SeasonMatch[] {
  const matches = new Map<string, SeasonMatch>()
  for (const { game, other, won } of games) {
    const match = matches.get(game.seriesId) ?? {
      seriesId: game.seriesId,
      stage: game.stage,
      otherId: other?.teamId ?? null,
      wins: 0,
      losses: 0,
      won: null,
    }
    if (won === true) match.wins++
    if (won === false) match.losses++
    match.won = match.wins === match.losses ? null : match.wins > match.losses
    matches.set(game.seriesId, match)
  }
  return [...matches.values()]
}

/** A hero of a team with the matches it was picked in, which say more than games: a team takes it once in a match. */
export type ClubHero = HeroMate & { matches: number }

/** The heroes of a team, the one picked in most matches first. */
export const clubHeroes = (record: Games): ClubHero[] =>
  teamHeroes(record)
    .map((mate) => ({ ...mate, matches: matchesWith(mate) }))
    .sort((x, y) => y.matches - x.matches || y.games.length - x.games.length)

/** `whole` while the team played the hero in no other lane, so that its games need no lane to be found by. */
export type LaneHero = ClubHero & { whole: boolean }
export type LanePicks = { lane: Lane | null; heroes: LaneHero[] }

const inLane = ({ games }: Games, lane: Lane | null): Games => ({
  games: games.map((game) => ({
    ...game,
    side: { ...game.side, picks: game.side.picks.filter((pick) => pick.lane === lane) },
  })),
})

/** What a team picked for each lane, the usual heroes first; picks nobody recorded a lane for come last. */
export function lanePicks(record: Games): LanePicks[] {
  const whole = new Map(clubHeroes(record).map(({ hero, games }) => [hero.key, games.length]))
  return [...LANES, null]
    .map((lane) => ({
      lane,
      heroes: clubHeroes(inLane(record, lane)).map((mate) => ({
        ...mate,
        whole: whole.get(mate.hero.key) === mate.games.length,
      })),
    }))
    .filter(({ heroes }) => heroes.length > 0)
}

/** How much more often than elsewhere a ban is made before it tells anything: three games in a hundred. */
const TELLING = 0.03

/**
 * The bans a team makes more than the others do, or meets more than the others do: as many as asked of those that exceed
 * the rest of the competition most, the one made most often first. What everybody bans would stand in every list.
 */
export const clubBans = (
  feed: Pick<GameFeed, "games">,
  record: TeamRecord,
  whose: "own" | "against",
  size: number,
): BanHabit[] =>
  banHabits(feed, record.teamId, whose)
    .filter(({ games, share, elsewhere }) => share - elsewhere >= TELLING && games >= enoughForTeam(shownGames(record)))
    .slice(0, size)
    .sort((x, y) => y.games - x.games)

/** What a team won and lost in games of each length a reader asks about. */
export const lengthRows = (games: FeedGame[], team: string): (Tally & (typeof LENGTHS)[number])[] =>
  LENGTHS.map((length) => ({
    ...length,
    ...foundTally(findGames(games, { ...NOTHING_ASKED, team, min: length.min, max: length.max })),
  }))

/** The players of a team by lane; those whose lane nobody recorded come last. */
export function poolLanes(pools: PlayerPool[]): { lane: Lane | null; pools: PlayerPool[] }[] {
  return [...LANES, null]
    .map((lane) => ({ lane, pools: pools.filter((pool) => pool.lane === lane) }))
    .filter((group) => group.pools.length > 0)
}
