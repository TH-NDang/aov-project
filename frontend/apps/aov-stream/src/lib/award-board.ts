import type { CompetitionView, Lane, TournamentAward } from "@aov/community-contracts"
import { foldSearchText } from "@aov/ui/lib/search-text"
import { namesFinalsMvp, sameName } from "./peek-honours.ts"
import { LANE_NAMES, LANES } from "./tournament-model.ts"

/** The words a title may name a lane by, folded: its names in both languages and the short forms casters use. */
const LANE_WORDS = Object.fromEntries(
  LANES.map((lane) => [
    lane,
    new Set(
      [
        ...LANE_NAMES[lane],
        // vi-only: words matched in the titles organizers write, never shown.
        ...{
          TOP: ["Caesar", "Đường Tà Thần", "Đường trên", "Dark Slayer", "Slayer lane", "Top", "Top lane", "DSL"],
          JUNGLE: ["Rừng", "Jungler", "JG"],
          MID: ["Giữa", "Mid", "Middle"],
          DRAGON: [
            "Rồng",
            "Đường dưới",
            "Abyssal Dragon",
            "Dragon lane",
            "AD",
            "ADC",
            "AD carry",
            "Farm",
            "Bot",
            "Bot lane",
          ],
          SUPPORT: ["SP", "Roam", "Roamer"],
        }[lane],
      ].map(foldSearchText),
    ),
  ]),
) as Record<Lane, Set<string>>

/**
 * The award a title is one part of, and the lane it names, as "All-Star Team · Mid" is the mid lane of "All-Star
 * Team"; null where the title names no lane after it.
 */
export function titleLane(title: string): { base: string; lane: Lane } | null {
  const found = title.match(/^(.*\S)\s*[·:|–—-]\s*([^·:|–—-]+?)\s*$/) ?? title.match(/^(.*\S)\s*\(([^()]+)\)\s*$/)
  if (!found) return null
  const word = foldSearchText(found[2]!)
  const lane = LANES.find((key) => LANE_WORDS[key].has(word))
  return lane ? { base: found[1]!.trim(), lane } : null
}

/**
 * The lane the roster of a competition gives the player an award names: by the player it links, else by the name it
 * was given, in the team it names where it names one; null where the roster gives none, or more than one.
 */
function rosterLane(view: CompetitionView, award: TournamentAward): Lane | null {
  const { rosters, players } = view.content
  const own = rosters.filter(
    (row) =>
      (award.playerId
        ? row.playerId === award.playerId
        : sameName(award.recipientName, players[row.playerId]?.nickname)) &&
      (!award.teamId || row.teamId === award.teamId),
  )
  const lanes = new Set(own.map((row) => row.lane).filter((lane) => lane != null))
  return lanes.size === 1 ? [...lanes][0]! : null
}

export type AwardPlace = { award: TournamentAward; lane: Lane | null }

/** Words of a title that names a best line-up, folded, in English or in Vietnamese: "Best Line-up", "Team of the Week". */
const LINEUP_TITLE = /\b(?:line ?-?up|team of|all ?-?star|doi hinh)\b/

/**
 * The awards of one title. `finals` marks the Finals MVP, which a plate names; a `lineup` names a player a lane, as a
 * best line-up does, and holds its players in lane order.
 */
export type AwardGroup = { title: string; finals: boolean; lineup: boolean; awards: AwardPlace[] }

/**
 * The awards of a competition by their title, in the order the titles first come. The parts of a line-up titled each
 * by its lane ("All-Star Team · Jungle") come together under the title they share. A title becomes a line-up
 * where its parts name their lanes, or where it names several players the roster gives each a lane of their own.
 */
export function awardGroups(view: CompetitionView, awards: readonly TournamentAward[]): AwardGroup[] {
  const groups = new Map<string, AwardGroup & { told: boolean }>()
  for (const award of awards) {
    const named = titleLane(award.title)
    const title = named?.base ?? award.title
    const key = foldSearchText(title.trim())
    let group = groups.get(key)
    if (!group)
      groups.set(key, (group = { title, finals: namesFinalsMvp(title), lineup: false, told: false, awards: [] }))
    group.told ||= !!named
    group.awards.push({ award, lane: named?.lane ?? rosterLane(view, award) })
  }
  return [...groups.values()].map(({ told, ...group }) => {
    const lanes = group.awards.map(({ lane }) => lane).filter((lane) => lane != null)
    // A line-up of five is listed lane by lane, by organizers and Liquipedia alike. Where the rosters do not give its
    // players one lane each, as when a substitute played out of the lane the roster gives them, the list's order
    // tells each player's lane.
    const everyLane = lanes.length === LANES.length && new Set(lanes).size === LANES.length
    if (!told && !everyLane && group.awards.length === LANES.length && LINEUP_TITLE.test(foldSearchText(group.title)))
      return { ...group, lineup: true, awards: group.awards.map((place, index) => ({ ...place, lane: LANES[index]! })) }
    const lineup = group.awards.length > 1 && (told || (lanes.length > 1 && new Set(lanes).size === lanes.length))
    if (!lineup) return group
    const order = (lane: Lane | null) => (lane ? LANES.indexOf(lane) : LANES.length)
    return { ...group, lineup, awards: [...group.awards].sort((a, b) => order(a.lane) - order(b.lane)) }
  })
}

/**
 * The titles of weekly awards, folded: the week's best player ("MVP of the Week 3", "Player of The Week 3") and its
 * best line-up ("Best Line-up of Week 3", "Team of the Week 3"), in English or in Vietnamese, each with the week's
 * number, and a word in brackets after it ("MVP of Week 9 (Playoffs)").
 */
const WEEK_TITLES = {
  player: /^(?:(?:mvp|player) of (?:the )?week|mvp tuan) (\d+)(?: *\([^()]*\))?$/,
  lineup: /^(?:(?:best line[- ]?up|team) of (?:the )?week|doi hinh tieu bieu tuan) (\d+)(?: *\([^()]*\))?$/,
} as const

/** The week a weekly award names and whether it names the week's best player or its best line-up; null otherwise. */
export function awardWeek(title: string): { week: number; best: keyof typeof WEEK_TITLES } | null {
  const folded = foldSearchText(title.trim()).replace(/\s+/g, " ")
  for (const best of ["player", "lineup"] as const) {
    const found = WEEK_TITLES[best].exec(folded)
    if (found) return { week: Number(found[1]), best }
  }
  return null
}

/** One week of a competition's weekly awards: the week's best players and its best line-up, in lane order. */
export type AwardWeek = { week: number; players: AwardPlace[]; lineup: AwardPlace[] }

/**
 * The weekly awards of a competition as one row a week, the latest first, and the groups that are not weekly, in their
 * order. A week without one of its two awards keeps that side empty.
 */
export function awardWeeks(groups: readonly AwardGroup[]): { weeks: AwardWeek[]; rest: AwardGroup[] } {
  const weeks = new Map<number, AwardWeek>()
  const rest: AwardGroup[] = []
  for (const group of groups) {
    const named = awardWeek(group.title)
    if (!named) {
      rest.push(group)
      continue
    }
    const row = weeks.get(named.week) ?? { week: named.week, players: [], lineup: [] }
    ;(named.best === "player" ? row.players : row.lineup).push(...group.awards)
    weeks.set(named.week, row)
  }
  const order = (lane: Lane | null) => (lane ? LANES.indexOf(lane) : LANES.length)
  return {
    weeks: [...weeks.values()]
      .map((row) => ({ ...row, lineup: [...row.lineup].sort((a, b) => order(a.lane) - order(b.lane)) }))
      .sort((a, b) => b.week - a.week),
    rest,
  }
}
