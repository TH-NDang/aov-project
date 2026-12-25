import type { CompetitionSlot, PlannedMatch } from "@aov/community-contracts"
import { calendarDaysBetween, dayKeyInZone, formatInZone } from "@aov/ui/lib/time-zone"
import { bracketRoundName, bracketRoundOf } from "./bracket-model.ts"
import { matchRoundLabel, matchUnderway, matchWinner } from "./competition-model.ts"
import { stageName } from "./match-labels.ts"
import { dayMoment } from "./match-days.ts"
import { matchState, type CompetitionMatch } from "./match-model.ts"
import { competitionNames } from "./season-name.ts"
import { foldSearchText } from "@aov/ui/lib/search-text"

export type ScheduleScope = "all" | "upcoming" | "results"

const startOf = (entry: CompetitionMatch) => Date.parse(entry.match.scheduledAt || "")

/** The day a match without an hour is set for, as its plan gives it; null once it has an hour, or while it has none. */
export const plannedDay = (entry: CompetitionMatch) =>
  Number.isNaN(startOf(entry)) && entry.match.day ? entry.match.day : null

/**
 * Where a match stands in time order: its start, or for one with only a day, the end of that day where it is played,
 * so it follows the day's matches that have an hour.
 */
function orderOf(entry: CompetitionMatch) {
  const day = plannedDay(entry)
  return day ? dayMoment(day, entry.competition.content.plan.timezone || "UTC", "23:59") : startOf(entry)
}

/**
 * A schedule in reading order. `upcoming` holds what is on now, then what comes next soonest first (a match with a
 * day but no hour after that day's others), then the matches still waiting for a date. `results` holds everything already played, newest first; a match whose result was never
 * entered stays at its date, and one without a date closes the list.
 */
export function scheduleParts(entries: CompetitionMatch[], now = Date.now()) {
  const live: CompetitionMatch[] = []
  const ahead: CompetitionMatch[] = []
  const open: CompetitionMatch[] = []
  const played: CompetitionMatch[] = []
  for (const entry of entries) {
    const state = matchState(entry, now)
    if (state === "UPCOMING" || (state === "UNSCHEDULED" && plannedDay(entry))) ahead.push(entry)
    else if (state === "UNSCHEDULED") open.push(entry)
    else if (matchUnderway(entry, now)) live.push(entry)
    else played.push(entry)
  }
  const soonest = (a: CompetitionMatch, b: CompetitionMatch) => orderOf(a) - orderOf(b)
  const newest = (a: CompetitionMatch, b: CompetitionMatch) => {
    const [first, second] = [startOf(a), startOf(b)]
    if (Number.isNaN(first) || Number.isNaN(second)) return Number(Number.isNaN(first)) - Number(Number.isNaN(second))
    return second - first
  }
  return { upcoming: [...live.sort(soonest), ...ahead.sort(soonest), ...open], results: played.sort(newest) }
}

export type ScheduleGroup = {
  /** "live", "open" for matches without a date, otherwise the day as yyyy-mm-dd in the reader's zone. */
  key: string
  /** The start of the first match of a dated group, to write the day from. */
  at: number | null
  items: CompetitionMatch[]
}

/**
 * Neighbouring matches of an ordered schedule gathered under one heading: the matches on now, then one group per day
 * in `timeZone`, and the matches without a date. The order of `entries` is kept.
 */
export function scheduleGroups(entries: CompetitionMatch[], timeZone: string, now = Date.now()): ScheduleGroup[] {
  const groups: ScheduleGroup[] = []
  for (const entry of entries) {
    // A day without an hour is a date on the calendar, the same in every zone.
    const day = plannedDay(entry)
    const at = day ? dayMoment(day, timeZone) : startOf(entry)
    const dated = !Number.isNaN(at)
    const key = matchUnderway(entry, now) ? "live" : (day ?? (dated ? dayKeyInZone(at, timeZone) : "open"))
    const last = groups.at(-1)
    if (last?.key === key) last.items.push(entry)
    else groups.push({ key, at: dated && key !== "live" ? at : null, items: [entry] })
  }
  return groups
}

type OpenCount = { entry: CompetitionMatch; count: number }

/** The matches `open` picks, counted by competition or by stage of one competition, and the others. */
function countOpen(
  entries: CompetitionMatch[],
  by: "competition" | "stage",
  open: (entry: CompetitionMatch) => boolean,
) {
  const counted = new Map<string, OpenCount>()
  const rest: CompetitionMatch[] = []
  for (const entry of entries) {
    if (!open(entry)) {
      rest.push(entry)
      continue
    }
    const key = by === "stage" ? `${entry.competition.id}:${entry.match.stageCode}` : entry.competition.id
    const known = counted.get(key)
    counted.set(key, { entry: known?.entry ?? entry, count: (known?.count ?? 0) + 1 })
  }
  return { undecided: [...counted.values()], rest }
}

const nobodyKnown = (entry: CompetitionMatch) => matchSides(entry).every((side) => !side.known)

/**
 * Matches that name neither a team nor a day, counted by competition or, in the schedule of one competition, by stage;
 * and the others. A bracket drawn before its teams are known holds dozens of them, each saying the same.
 */
export function undecidedMatches(entries: CompetitionMatch[], by: "competition" | "stage" = "competition") {
  return countOpen(entries, by, (entry) => Number.isNaN(startOf(entry)) && !entry.match.day && nobodyKnown(entry))
}

/**
 * Matches set for a day whose teams are not paired yet, such as a Swiss round's, counted the same way; and the others.
 * Under the day's heading they say how many are to come there rather than a row each of open slots.
 */
export function unpairedOnDay(entries: CompetitionMatch[], by: "competition" | "stage" = "competition") {
  return countOpen(entries, by, (entry) => !!plannedDay(entry) && nobodyKnown(entry))
}

/** The day a match falls on for the reader, as an address carries it; "unscheduled" while it has no date. */
export function scheduleDay(entry: CompetitionMatch, timeZone: string) {
  return dayKeyInZone(entry.match.scheduledAt, timeZone) || plannedDay(entry) || "unscheduled"
}

/**
 * A day taken from an address, kept only when a match falls on it. A day picked in another zone, or copied from a
 * shared link, may not exist in the reader's zone; then nothing is filtered.
 */
export function knownScheduleDay(entries: CompetitionMatch[], timeZone: string, day: string | null) {
  return day && entries.some((entry) => scheduleDay(entry, timeZone) === day) ? day : ""
}

/** The words a reader uses for the days next to today, in Vietnamese and in English. */
const NEAR_DAYS = {
  yesterday: ["Hôm qua", "Yesterday"],
  today: ["Hôm nay", "Today"],
  tomorrow: ["Ngày mai", "Tomorrow"],
} as const

/** A day written for a heading in `locale`, with the word a reader uses for the days next to today. */
export function dayHeading(at: number, timeZone: string, now = Date.now(), locale = "vi-VN") {
  const away = calendarDaysBetween(now, at, timeZone)
  const near = away === 0 ? NEAR_DAYS.today : away === 1 ? NEAR_DAYS.tomorrow : away === -1 ? NEAR_DAYS.yesterday : null
  return {
    near: near && near[locale.startsWith("en") ? 1 : 0],
    date: formatInZone(at, timeZone, { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" }, locale),
  }
}

/** A team that may still come to an open slot. */
export type MaybeTeam = {
  teamId: string
  name: string
  fullName: string
  logoUrl?: string
  logoDarkUrl?: string | null
}

export type MatchSide = {
  side: "a" | "b"
  teamId: string | null
  /** The short name where the team has one; a slot still open says how it will be filled. */
  name: string
  fullName: string
  /** For a narrow place: an open slot says no more than which outcome it waits for. */
  brief: string
  logoUrl?: string
  logoDarkUrl?: string | null
  /** False while the slot waits for a seed or for the result of another match. */
  known: boolean
  /** For an open slot, the teams that may still come to it, at most `MAYBE`; empty when more could, or none is known. */
  maybe: MaybeTeam[]
  /** Those teams as a choice in words ("FPL, ONE, BRU or FS"), for a place with room; null when none is named. */
  choice: string | null
  score: number | null
  won: boolean
  lost: boolean
}

/** The longest name of an open slot a narrow place has room for. */
const BRIEF = 16
/** What an open slot waits for, in Vietnamese and in English. */
const WAITING: Partial<Record<CompetitionSlot["type"], readonly [vi: string, en: string]>> = {
  WINNER: ["Chờ đội thắng", "Winner to come"],
  LOSER: ["Chờ đội thua", "Loser to come"],
}

/** Names of a slot still open, in Vietnamese and in English. */
const OPEN_SLOT = {
  team: ["Đội chưa có thông tin", "No team information yet"],
  undecided: ["Chờ xác định", "TBD"],
} as const

/** The most teams an open slot names as the ones that may come to it; past that it names the match it waits for. */
const MAYBE = 4

/**
 * The teams that may still come to an open slot: the two teams of the match whose winner (or loser) it takes, or,
 * where those are open too, the teams that may still reach that match. Empty when more than `MAYBE` could, or when a
 * slot on the way waits for a seed or an editor.
 */
function maybeTeams(entry: CompetitionMatch, slot: CompetitionSlot, depth = 0): string[] {
  if (slot.type === "TEAM") return slot.teamId ? [slot.teamId] : []
  if ((slot.type !== "WINNER" && slot.type !== "LOSER") || depth > 3) return []
  const { plan, resolved } = entry.competition.content
  const source = plan.matches.find((match) => match.key === slot.matchKey)
  if (!source) return []
  const result = resolved.find((item) => item.key === source.key)
  const [a, b] = [result?.teamAId || source.a.teamId, result?.teamBId || source.b.teamId]
  const winner = matchWinner({ ...entry, match: source, result })
  if (winner && a && b) return [(winner === "a") === (slot.type === "WINNER") ? a : b]
  const sides = [a ? [a] : maybeTeams(entry, source.a, depth + 1), b ? [b] : maybeTeams(entry, source.b, depth + 1)]
  if (sides.some((side) => !side.length)) return []
  const all = sides.flat()
  return all.length <= MAYBE ? all : []
}

/** The short names of both teams of a planned match ("SGP–FL"), or null while one of them is open. */
function pairing(entry: CompetitionMatch, match: PlannedMatch) {
  const { resolved, teams } = entry.competition.content
  const result = resolved.find((item) => item.key === match.key)
  const names = [result?.teamAId || match.a.teamId, result?.teamBId || match.b.teamId].map((id) => {
    const team = id ? teams[id] : undefined
    return team?.shortName || team?.name
  })
  return names.every(Boolean) ? names.join("–") : null
}

function roundInBracket(entry: CompetitionMatch, match: PlannedMatch, locale: string) {
  const round = bracketRoundOf({ ...entry, match })
  return round && bracketRoundName(round, locale)
}

/** How an open slot will be filled: by one of the two teams that play for it, or by the round that decides it. */
function slotName(entry: CompetitionMatch, slot: CompetitionSlot, english: boolean) {
  if (slot.type === "TEAM") return OPEN_SLOT.team[english ? 1 : 0]
  if (slot.type === "SEED" && slot.seed != null) return english ? `Seed ${slot.seed}` : `Hạt giống ${slot.seed}`
  if (slot.type === "WINNER" || slot.type === "LOSER") {
    const { matches, stages } = entry.competition.content.plan
    const source = matches.find((match) => match.key === slot.matchKey)
    const locale = english ? "en-US" : "vi-VN"
    const stage = stages.find((item) => item.code === source?.stageCode)
    const round =
      source &&
      (pairing(entry, source) ?? matchRoundLabel(source, stage, locale) ?? roundInBracket(entry, source, locale))
    const outcome = slot.type === "WINNER" ? (english ? "Winner of" : "Thắng") : english ? "Loser of" : "Thua"
    if (round) return `${outcome} ${round}`
    return english ? `${outcome} the previous match` : `${outcome} trận trước`
  }
  return slot.label || OPEN_SLOT.undecided[english ? 1 : 0]
}

/**
 * Both sides of a match as a row shows them: the resolved team, its score and whether it won. An open slot is named
 * in `locale`.
 */
export function matchSides(entry: CompetitionMatch, locale = "vi-VN"): [MatchSide, MatchSide] {
  const { match, result, competition } = entry
  const english = locale.startsWith("en")
  const winner = matchWinner(entry)
  const side = (key: "a" | "b"): MatchSide => {
    const teamId = (key === "a" ? result?.teamAId : result?.teamBId) || match[key].teamId || null
    const team = teamId ? competition.content.teams[teamId] : undefined
    const name = team?.shortName || team?.name || slotName(entry, match[key], english)
    const maybe = team
      ? []
      : maybeTeams(entry, match[key]).flatMap((id) => {
          const known = competition.content.teams[id]
          if (!known) return []
          const short = known.shortName || known.name
          return [
            { teamId: id, name: short, fullName: known.name, logoUrl: known.logoUrl, logoDarkUrl: known.logoDarkUrl },
          ]
        })
    const names = maybe.map((one) => one.name)
    const choice =
      names.length > 1
        ? `${names.slice(0, -1).join(", ")} ${english ? "or" : "hoặc"} ${names.at(-1)}`
        : (names[0] ?? null)
    // A narrow place names two teams that may come as a choice between them; more by their logos and the match.
    const either = names.length <= 2 ? choice : null
    const waiting = !team && name.length > BRIEF ? WAITING[match[key].type]?.[english ? 1 : 0] : undefined
    return {
      side: key,
      teamId,
      name,
      fullName: team?.name || name,
      brief: either ?? waiting ?? name,
      logoUrl: team?.logoUrl,
      logoDarkUrl: team?.logoDarkUrl,
      known: !!team,
      maybe,
      choice,
      score: (key === "a" ? result?.scoreA : result?.scoreB) ?? null,
      won: winner === key,
      lost: winner != null && winner !== key,
    }
  }
  return [side("a"), side("b")]
}

/**
 * What a match says about its round, in `locale`: the label worth showing, the round of the bracket it stands in, or
 * the name of its stage.
 */
export function matchRound(entry: CompetitionMatch, locale = "vi-VN") {
  const stage = entry.competition.content.plan.stages.find((item) => item.code === entry.match.stageCode)
  return (
    matchRoundLabel(entry.match, stage, locale) ??
    roundInBracket(entry, entry.match, locale) ??
    (stage ? stageName(stage.name) : null)
  )
}

/** Everything a reader may type to find a match: both teams, the competition and who runs it. */
export function matchSearchKey(entry: CompetitionMatch) {
  const { plan, teams, circuit } = entry.competition.content
  const names = matchSides(entry).flatMap((side) => {
    const team = side.teamId ? teams[side.teamId] : undefined
    return team ? [team.name, team.shortName, ...(team.aliases ?? [])] : []
  })
  return foldSearchText(
    [...names, ...competitionNames(entry.competition), plan.circuit, circuit?.shortName, plan.organizer]
      .filter(Boolean)
      .join(" "),
  )
}
