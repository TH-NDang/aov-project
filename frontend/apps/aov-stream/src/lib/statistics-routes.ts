import { QUESTION_KEYS, writeQuestion, type GameOrder, type Question } from "./finder-model.ts"
import type { FeedHero } from "./game-feed.ts"

/**
 * The places of a competition's statistics: the overview, which the address leaves out, the list of every hero, the
 * heroes in tiers, every player in numbers, the teams, whose pages stand among them, every team in numbers, the search of
 * the games by their draft, the games a link names, only to be read, and every player named the best of a game.
 */
const STATS_PARTS = ["overview", "heroes", "tiers", "players", "teams", "clubs", "games", "found", "mvps"] as const
export type StatsPart = (typeof STATS_PARTS)[number]

/** What an address of the statistics opens: a part, or one hero or one team on a page of its own. */
export type StatsPlace = {
  part: StatsPart
  hero?: string | null
  team?: string | null
  /** The games of a hero or a team opened in its place: those it was picked or banned in, or those it played. */
  list?: StatsList | null
  /** The game chosen in the season of a team. */
  game?: string | null
  /** The period counted, when it is not the whole competition. */
  scope?: string | null
  /** One player, on a page of their own over the statistics. */
  player?: string | null
  /** The row of the player's page that opens with it, such as one hero's games. */
  row?: string | null
  /** The player or the team that the one opened is set against. */
  versus?: string | null
}
/** Games a hero was picked or banned in, or a team played; or every hero that stood beside a hero, or against it. */
export type StatsList = "picks" | "bans" | "games" | "with" | "against"
const LISTS: StatsList[] = ["picks", "bans", "games", "with", "against"]

/** Every key of the address the statistics own. */
export const STATS_KEYS: string[] = [
  "view",
  "hero",
  "profile",
  "row",
  "club",
  "beside",
  "list",
  "rel",
  "game",
  "in",
  "by",
  "as",
  "sort",
  ...QUESTION_KEYS,
]

export function statsPlace(params: URLSearchParams): StatsPlace {
  const view = params.get("view")
  const part = STATS_PARTS.find((item) => item === view) ?? "overview"
  const hero = params.get("hero")
  const team = part === "teams" && !hero ? params.get("club") : null
  return {
    // A hero has a page of its own, which stands among the heroes; a team has one among the teams.
    part: hero ? "heroes" : part,
    hero,
    team,
    list: LISTS.find((item) => item === params.get("list")) ?? null,
    game: team ? params.get("game") : null,
    scope: params.get("in"),
    player: params.get("profile"),
    row: params.get("profile") ? params.get("row") : null,
    versus: params.get("beside"),
  }
}

type Target = Partial<Omit<StatsPlace, "hero">> & {
  /** `team` opens a team's page; a question about a team names it in the question. */
  hero?: Pick<FeedHero, "key"> | string | null
  question?: Partial<Question>
  sort?: GameOrder
}

/** Whether an address stands on the statistics of a competition, on any page of them. */
export function inStatistics(address: string, competitionId: string) {
  const [path, query] = address.split("#")[0]!.split("?")
  return (
    path === `/competitions/${encodeURIComponent(competitionId)}` && new URLSearchParams(query).get("tab") === "stats"
  )
}

/**
 * The address of a place in the statistics of a competition. A question opens the games it names, only to be read,
 * unless it is asked in the search (`part` "games"), where it can be changed.
 */
export function statsHref(
  competitionId: string,
  { part, hero, team, list, game, scope, question, sort, player, row, versus }: Target = {},
) {
  const params = new URLSearchParams({ tab: "stats" })
  const opened = question ? (part === "games" ? "games" : "found") : part
  if (opened && opened !== "overview" && !hero) params.set("view", opened)
  if (hero) params.set("hero", typeof hero === "string" ? hero : hero.key)
  else if (player && !question) {
    params.set("profile", player)
    if (row) params.set("row", row)
  }
  if (team && opened === "teams") params.set("club", team)
  if (versus && (params.has("profile") || params.has("club"))) params.set("beside", versus)
  if (list && (hero || team)) params.set("list", list)
  if (game && params.has("club")) params.set("game", game)
  for (const [key, value] of question ? writeQuestion(question) : []) params.set(key, value)
  if (sort && sort !== "new") params.set("sort", sort)
  if (scope) params.set("in", scope)
  return `/competitions/${encodeURIComponent(competitionId)}?${params}`
}

/**
 * What is open over the statistics, each in a panel of its own: every hero, the heroes in tiers, one hero, every player
 * in numbers, one team, every team in numbers, the search of the games, the games a link names, every player named the
 * best of a game or one player.
 */
export type StatsPanel =
  "heroes" | "tiers" | "hero" | "players" | "team" | "clubs" | "games" | "found" | "mvps" | "player"

/** The panels an address opens by their name alone. */
const PANELS = ["heroes", "tiers", "players", "clubs", "games", "found", "mvps"] as const

export function statsPanel(params: URLSearchParams): StatsPanel | null {
  if (params.get("tab") !== "stats") return null
  if (params.get("hero")) return "hero"
  if (params.get("profile")) return "player"
  const view = params.get("view")
  if (view === "teams") return params.get("club") ? "team" : null
  return PANELS.find((panel) => panel === view) ?? null
}

/**
 * The statistics behind what is open over them, where the reader did not open it from them in this visit (a link from
 * elsewhere, a reload): the statistics alone, in the period the address counts.
 */
export function statsBehind(competitionId: string, params: URLSearchParams) {
  const next = new URLSearchParams(params)
  if (statsPanel(params))
    for (const key of [
      "view",
      "hero",
      "profile",
      "row",
      "club",
      "beside",
      "list",
      "game",
      "rel",
      "sort",
      "by",
      "as",
      ...QUESTION_KEYS,
    ])
      next.delete(key)
  return `/competitions/${encodeURIComponent(competitionId)}?${next}`
}
