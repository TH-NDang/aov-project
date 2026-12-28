import type { CompetitionPlan, CompetitionStage, CompetitionView, PlannedMatch } from "@aov/community-contracts"
import { eventSpan, expectedMonths } from "@aov/community-contracts/event-dates"
import { playedOrder } from "@aov/community-contracts/match-honours"
import { currentTimeZone, dayKeyInZone, isValidTimeZone } from "@aov/ui/lib/time-zone"
import { matchRound } from "./match-labels.ts"
import { matchState, type CompetitionMatch } from "./match-model.ts"

/** A match is treated as under way for this long after its start when no score has been entered yet. */
const UNDERWAY_WINDOW = 3 * 60 * 60 * 1000

const startOf = (entry: CompetitionMatch) => Date.parse(entry.match.scheduledAt || "")

/** Whether a match without a score started recently enough to be on now. Never read from a status field. */
export function matchUnderway(entry: CompetitionMatch, now = Date.now()) {
  const at = startOf(entry)
  return matchState(entry, now) === "PENDING" && now - at < UNDERWAY_WINDOW
}

/**
 * The matches a reader wants first: what is on now, what comes next, then the latest results. Each part keeps its own
 * order (soonest first for what is ahead, newest first for what is done), so the row reads from now outward.
 */
export function matchStrip(entries: CompetitionMatch[], now = Date.now(), ahead = 6, done = 6) {
  const timed = entries.filter((entry) => Number.isFinite(startOf(entry)))
  const underway = timed.filter((entry) => matchUnderway(entry, now)).sort((a, b) => startOf(a) - startOf(b))
  const upcoming = timed
    .filter((entry) => matchState(entry, now) === "UPCOMING")
    .sort((a, b) => startOf(a) - startOf(b))
    .slice(0, Math.max(0, ahead - underway.length))
  const results = timed
    .filter((entry) => {
      const state = matchState(entry, now)
      return state === "FINISHED" || state === "SCORED"
    })
    .sort((a, b) => startOf(b) - startOf(a))
    .slice(0, done)
  return [...underway, ...upcoming, ...results]
}

/** The matches shown on an event's stage: those on now and next, or the latest results once none is left. */
export function eventMatches(entries: CompetitionMatch[], now = Date.now()) {
  const matches = matchStrip(entries, now, 4, 2)
  const ahead = matches.filter((item) => item.result?.scoreA == null)
  return (ahead.length ? ahead : matches).slice(0, 4)
}

/** The side that won a decided match, or null while it is open. */
export function matchWinner(entry: CompetitionMatch): "a" | "b" | null {
  const { scoreA, scoreB } = entry.result || {}
  if (scoreA == null || scoreB == null || scoreA === scoreB) return null
  return matchState(entry) === "FINISHED" ? (scoreA > scoreB ? "a" : "b") : null
}

/**
 * A match label worth showing beside the teams, in `locale`. A name an editor typed wins; imported plans repeat the
 * stage and the two team codes in every name ("Playoffs · BAC vs ANK"), which says nothing the row does not already
 * show, and name their rounds in English ("Week 3"), which reads in the reader's language. A match without a name
 * reads its title.
 */
export const matchRoundLabel = (match: PlannedMatch, stage?: Pick<CompetitionStage, "name"> | null, locale = "vi-VN") =>
  matchRound(match.label, match.title, locale, stage?.name)

type CodeNames = Readonly<Record<string, readonly [vi: string, en: string]>>

export const STAGE_FORMAT_NAMES: CodeNames = {
  ROUND_ROBIN: ["Vòng tròn", "Round robin"],
  SINGLE_ELIMINATION: ["Loại trực tiếp", "Single elimination"],
  DOUBLE_ELIMINATION: ["Nhánh thắng – nhánh thua", "Upper bracket / lower bracket"],
}

const ELIMINATION = ["SINGLE_ELIMINATION", "DOUBLE_ELIMINATION"]

/** Whether a stage is a bracket. */
export const isElimination = ({ format }: Pick<CompetitionStage, "format">) => ELIMINATION.includes(format)

/** Whether a stage is drawn as a bracket: an elimination, or a stage whose matches name the ones they come from. */
export const isDrawnAsBracket = ({ matches }: Pick<CompetitionPlan, "matches">, stage: CompetitionStage) =>
  isElimination(stage) || matches.some(({ stageCode, a, b }) => stageCode === stage.code && (a.matchKey || b.matchKey))

/**
 * Whether every stage of a competition let a team pick a hero again within a series (the standard draft of the early
 * years). Its heroes are not counted: picks repeated within a series say little about the game of the time.
 */
export const heroesRepeat = ({ stages }: { stages: readonly Pick<CompetitionStage, "draftRule">[] }) =>
  stages.length > 0 && stages.every((stage) => stage.draftRule === "STANDARD")

export const TIER_NAMES: CodeNames = {
  S: ["Hạng S", "S-Tier"],
  A: ["Hạng A", "A-Tier"],
  B: ["Hạng B", "B-Tier"],
  C: ["Hạng C", "C-Tier"],
  D: ["Hạng D", "D-Tier"],
}
export const VENUE_MODE_NAMES: CodeNames = {
  ONLINE: ["Trực tuyến", "Online"],
  OFFLINE: ["Tại sân khấu", "Offline"],
  HYBRID: ["Kết hợp", "Hybrid"],
}
export const COMPETITION_TYPE_NAMES: CodeNames = {
  LEAGUE: ["Giải vô địch", "League"],
  CUP: ["Cúp", "Cup"],
  QUALIFIER: ["Vòng loại", "Qualifier"],
  SHOWMATCH: ["Giao hữu", "Showmatch"],
  SOLO: ["Solo 1v1", "1v1"],
}

/** The name of a coded value through `text`, or undefined for a code the table does not know. */
export function codeName(names: CodeNames, code: string | null | undefined, text: (vi: string, en: string) => string) {
  const pair = code ? names[code] : undefined
  return pair && text(pair[0], pair[1])
}

export type CompetitionStatus = "ONGOING" | "UPCOMING" | "ANNOUNCED" | "FINISHED" | "CANCELLED"

/** What a status is read from: the results, where they are at hand, tell when the last match has been played. */
type StatusContent = Pick<CompetitionView["content"], "tournament" | "plan"> &
  Partial<Pick<CompetitionView["content"], "resolved">>

/** Today on the calendar where a competition is played. */
const todayOf = ({ plan }: StatusContent, now: number) =>
  dayKeyInZone(now, isValidTimeZone(plan?.timezone) ? plan.timezone : currentTimeZone())

/**
 * The status the published dates give against today on the calendar where the competition is played. A month it is
 * expected in only announces it, also once that month has come.
 */
function datedStatus(content: StatusContent, now: number): CompetitionStatus | null {
  const { tournament } = content
  const today = todayOf(content, now)
  const { startsOn, endsOn } = tournament
  if (endsOn && endsOn.slice(0, 10) < today) return "FINISHED"
  if (startsOn && startsOn.slice(0, 10) > today) return "UPCOMING"
  if (startsOn && (!endsOn || endsOn.slice(0, 10) >= today)) return "ONGOING"
  return expectedMonths(tournament) ? "ANNOUNCED" : null
}

/**
 * Whether a competition has been played to its end: its last day has come, every match of the bracket played last is
 * decided, and no other match is still ahead. A competition that ends in a table may go on in matches or a stage the
 * plan does not hold yet, so its results alone never end it.
 */
function isPlayedOut(content: StatusContent, now: number) {
  const { tournament, plan, resolved } = content
  if (!resolved?.length || !tournament.endsOn || tournament.endsOn.slice(0, 10) > todayOf(content, now)) return false
  if (!plan.stages.every((stage) => plan.matches.some((match) => match.stageCode === stage.code))) return false
  const last = playedOrder(plan.stages, plan.matches).at(-1)
  if (!last || !isDrawnAsBracket(plan, last)) return false
  const results = new Map(resolved.map((result) => [result.key, result]))
  return plan.matches.every((match) => {
    const state = matchState({ match, result: results.get(match.key) }, now)
    return match.stageCode === last.code ? state === "FINISHED" : state !== "UPCOMING"
  })
}

/**
 * Uses the edited status when there is one; otherwise reads it from the published dates against today on the calendar
 * where the competition is played (`plan.timezone`), so the status turns at local midnight there, not at UTC midnight.
 * A status edited before the event ("upcoming", "announced") goes stale on its first day, so from then on the dates
 * decide: nobody has to remember to change it while the matches are already being played. One that is on ends with the
 * result of its final, on its last day, so that the champion and the prizes do not wait for an editor either.
 */
export function competitionStatus(content: StatusContent, now = Date.now()): CompetitionStatus | null {
  const edited = content.tournament.status
  const dated = datedStatus(content, now)
  const before = edited === "UPCOMING" || edited === "ANNOUNCED"
  const stale = !edited || edited === "UNKNOWN" || (before && (dated === "ONGOING" || dated === "FINISHED"))
  const status = stale ? dated : (edited as CompetitionStatus)
  return status === "ONGOING" && isPlayedOut(content, now) ? "FINISHED" : status
}

/** Whether nothing more is played in a competition: it is finished, or it was called off. */
export const isOver = (status: CompetitionStatus | null) => status === "FINISHED" || status === "CANCELLED"

/** The day a competition starts, or the first of the month it is expected in; undefined when neither is known. */
export const firstDay = ({ content }: CompetitionView) => eventSpan(content.tournament)?.from

/** Newest first; competitions without a place in time go last. */
export const byRecency = (a: CompetitionView, b: CompetitionView) =>
  (firstDay(b) ?? "").localeCompare(firstDay(a) ?? "")

/** Soonest first, for what has not started yet; competitions without a place in time go last. */
export const bySoonest = (a: CompetitionView, b: CompetitionView) =>
  (firstDay(a) ?? "9999").localeCompare(firstDay(b) ?? "9999")
