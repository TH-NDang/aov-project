import type { CompetitionView } from "@aov/community-contracts"
import { competitionChampion, type ChampionTeam } from "./champion-model.ts"
import { byRecency, competitionStatus, type CompetitionStatus } from "./competition-model.ts"
import { aheadCompetitions, seasonRows } from "./directory-model.ts"
import { everyWording } from "./event-words.ts"
import { partName } from "./season-name.ts"

const DAY = 86_400_000
const TIERS = ["S", "A", "B", "C", "D"]
/** The labels of one line keep this much of the year between them. */
const APART = 0.008
/** The shortest a span is drawn, about four days, so an event of one day can still be seen. */
const SHORTEST = 0.011
/** The room a season's label takes at least, as a share of the year: with its champion's crest, and without one. */
const LABEL = { won: 0.186, open: 0.175 }
/** The room the name of a part takes, for each of its letters and for the gap after it. */
const PART = { letter: 0.0068, gap: 0.0125 }

/** Which circuit a competition belongs to, or an empty text for one outside any. */
const circuitKey = ({ content }: CompetitionView) => content.circuit?.id || content.plan.circuit || ""

const tierRank = (view: CompetitionView) => {
  const rank = TIERS.indexOf(view.content.tournament.tier ?? "")
  return rank < 0 ? TIERS.length : rank
}

/** The highest tier of these seasons: a circuit is known by its main events, not by the latest part of one. */
export const topTier = (views: CompetitionView[]) => TIERS[Math.min(...views.map(tierRank))]

/** Competitions by circuit, each list newest first, the circuits in the order of their newest season. */
function byCircuit(views: CompetitionView[]) {
  const circuits = new Map<string, CompetitionView[]>()
  for (const view of [...views].sort(byRecency)) {
    const key = circuitKey(view)
    circuits.set(key, [...(circuits.get(key) ?? []), view])
  }
  return circuits
}

/** When a competition is played, as shares of the year; one that reaches over the year is cut at its edge. */
export type SeasonSpan = { view: CompetitionView; from: number; to: number }

export type SeasonBar = SeasonSpan & {
  /** The room of its label: from where the season starts, or to the end of the year for one that starts too late. */
  left: number
  right: number
  /** The line of its lane it stands on, since seasons whose labels would meet stand under each other. */
  line: number
  /** The rows of part names on the lines above it. */
  above: number
  /** Its qualifiers, wildcards and show matches, oldest first; one without days has no place in the year. */
  parts: SeasonPart[]
  /** Where the names of its parts stand: the free part of its line, as much of it as they need. */
  partsFrom: number
  partsTo: number
}

/** A part under its season's name; without days it has no place in the year. */
export type SeasonPart = { view: CompetitionView; name: string } & ({ from: number; to: number } | { from: null })

export type SeasonLane = {
  key: string
  /** The competitions outside any circuit. */
  other: boolean
  views: CompetitionView[]
  bars: SeasonBar[]
  lines: number
  /** The rows of part names on all of its lines. */
  tall: number
  /** Seasons of the year whose days are not known. */
  undated: CompetitionView[]
}

/** How much of a year has passed when a calendar day begins; before the year it is 0 and after it 1. */
export function shareOfYear(day: string | number, year: number) {
  const start = Date.UTC(year, 0, 1)
  const end = Date.UTC(year + 1, 0, 1)
  const at = typeof day === "number" ? day : Date.parse(`${day}T00:00:00Z`)
  return Math.min(1, Math.max(0, (at - start) / (end - start)))
}

function spanOf(view: CompetitionView, year: number): SeasonSpan | null {
  const { startsOn, endsOn } = view.content.tournament
  const first = startsOn || endsOn
  if (!first) return null
  const last = Date.parse(`${endsOn || startsOn}T00:00:00Z`) + DAY
  const from = Math.min(shareOfYear(first, year), 1 - SHORTEST)
  return { view, from, to: Math.max(shareOfYear(last, year), from + SHORTEST) }
}

type Unplaced = Omit<SeasonBar, "line" | "above" | "partsFrom" | "partsTo">

/** Puts each bar on the first line of its lane that has room for it and its label. */
function packed(bars: Unplaced[]): Pick<SeasonLane, "bars" | "lines" | "tall"> {
  const ends: number[] = []
  const lined = [...bars]
    .sort((a, b) => a.left - b.left)
    .map((bar) => {
      const free = ends.findIndex((end) => end + APART <= bar.left)
      const line = free < 0 ? ends.length : free
      const before = ends[line] ?? -APART
      ends[line] = bar.right
      return { ...bar, line, before }
    })
  // Names of parts start under their season, or further left where the rest of its line is too short for them.
  const named = lined.map(({ before, ...bar }, at) => {
    const partsTo = (lined.slice(at + 1).find((next) => next.line === bar.line)?.left ?? 1 + APART) - APART
    // Room for the name in whichever language takes more of it.
    const longest = (name: string) => Math.max(...everyWording(name).map((words) => words.length))
    const need = bar.parts.reduce((sum, part) => sum + longest(part.name) * PART.letter + PART.gap, 0)
    const partsFrom = Math.max(before + APART, Math.min(bar.left, partsTo - need))
    return { ...bar, partsFrom, partsTo, rows: Math.ceil(need / (partsTo - partsFrom) - 0.001) }
  })
  const rows = ends.map((_, line) => Math.max(0, ...named.filter((bar) => bar.line === line).map((bar) => bar.rows)))
  const sum = (list: number[]) => list.reduce((total, value) => total + value, 0)
  return {
    bars: named.map(({ rows: _, ...bar }) => ({ ...bar, above: sum(rows.slice(0, bar.line)) })),
    lines: Math.max(1, ends.length),
    tall: sum(rows),
  }
}

function lane(key: string, views: CompetitionView[], year: number): SeasonLane {
  const bars: Unplaced[] = []
  const undated: CompetitionView[] = []
  const rows = seasonRows(views)
  rows.forEach(({ view, part }, at) => {
    if (part) return
    const after = rows.findIndex((row, index) => index > at && !row.part)
    const parts = rows.slice(at + 1, after < 0 ? undefined : after).map((row) => row.view)
    const span = spanOf(view, year)
    if (!span) {
      undated.push(view, ...parts)
      return
    }
    const won = competitionStatus(view.content) === "FINISHED" && competitionChampion(view)
    const label = won ? LABEL.won : LABEL.open
    const left = Math.min(span.from, 1 - label)
    const { circuit, plan, tournament } = view.content
    bars.push({
      ...span,
      left,
      right: Math.max(span.to, left + label),
      parts: parts
        .map((item) => ({
          ...(spanOf(item, year) ?? { view: item, from: null }),
          name: partName(item.content.tournament.name, tournament.name, circuit?.name || plan.circuit || null, year),
        }))
        .sort((a, b) => (a.from ?? 2) - (b.from ?? 2)),
    })
  })
  return { key: key || "other", other: !key, views, undated, ...packed(bars) }
}

/** The seasons of one year as lanes, a lane per circuit: the highest tier first, then the newest season. */
export function seasonLanes(views: CompetitionView[], year: number): SeasonLane[] {
  const lanes = [...byCircuit(views)].map(([key, list]) => lane(key, list, year))
  const rank = ({ views: list }: SeasonLane) => Math.min(...list.map(tierRank))
  return lanes.sort((a, b) => Number(a.other) - Number(b.other) || rank(a) - rank(b))
}

export type ChampionBanner = {
  key: string
  /** The season the banner shows: the one its holder won, else for a circuit with no holder yet the one it plays. */
  view: CompetitionView
  /** Whether that season has a champion: false for a circuit whose first season is on or still ahead. */
  won: boolean
  /** How many seasons of the circuit in the list the holder has won, this one included; 0 when `won` is false. */
  titles: number
  /** The season of the circuit that is on now or next. */
  next: CompetitionView | null
}

/**
 * The circuits as banners hung over the directory, the highest tier first. Of each its latest champion, who holds the
 * title until the season on now ends; where it has none from the last `within` days, the season it plays, with no
 * holder yet. A circuit with neither hangs none.
 */
export function championBanners(views: CompetitionView[], { most = 6, within = 550, now = Date.now() } = {}) {
  const banners: ChampionBanner[] = []
  for (const [key, list] of byCircuit(views)) {
    if (!key) continue
    const mains = seasonRows(list).filter((row) => !row.part)
    // The main season stands before a part of it that is on too.
    const on = mains.find((row) => competitionStatus(row.view.content, now) === "ONGOING")?.view
    const next = on ?? aheadCompetitions(list, now)[0] ?? null
    const seasons = mains
      .filter((row) => competitionStatus(row.view.content, now) === "FINISHED")
      .map(({ view }) => ({ view, winner: competitionChampion(view)?.winner }))
      .filter((season) => season.winner)
    const [latest] = seasons
    const ended = latest && (latest.view.content.tournament.endsOn ?? latest.view.content.tournament.startsOn)
    const held = latest && !(ended && now - Date.parse(`${ended}T00:00:00Z`) > within * DAY) ? latest : null
    if (!held) {
      if (next) banners.push({ key, view: next, won: false, titles: 0, next })
      continue
    }
    const same = (winner: typeof held.winner) =>
      winner && held.winner && (winner.id ? winner.id === held.winner.id : winner.name === held.winner.name)
    banners.push({
      key,
      view: held.view,
      won: true,
      titles: seasons.filter((season) => same(season.winner)).length,
      next,
    })
  }
  return banners
    .map((banner, at) => ({ banner, at, rank: tierRank(banner.view) }))
    .sort((a, b) => a.rank - b.rank || a.at - b.at)
    .slice(0, most)
    .map(({ banner }) => banner)
}

/** One season of a circuit in its row: who won it, or none while it is on or still ahead. */
export type RowSeason = { view: CompetitionView; winner: ChampionTeam | null; status: CompetitionStatus | null }
/** A circuit over some years, with its seasons of each; `holder` is the season whose champion holds the title. */
export type CircuitRow = { key: string; view: CompetitionView; holder: string | null; years: RowSeason[][] }

/** The year a season belongs to: the one it is named for, else the one it starts in. */
const yearOf = ({ content: { tournament } }: CompetitionView) =>
  tournament.year ?? Number(tournament.startsOn?.slice(0, 4) ?? 0)

/**
 * The main circuits over the last `span` years, the newest year first, in the order of their banners: of each year its
 * seasons newest first, those that are over with their champion and the one on now or next without, so the two are
 * never told in one place.
 */
export function circuitRows(views: CompetitionView[], { span = 3, now = Date.now() } = {}) {
  const circuits = byCircuit(views)
  const rows = championBanners(views, { now }).map(({ key, view, won }) => {
    const mains = seasonRows(circuits.get(key)!).flatMap((row) => (row.part ? [] : [row.view]))
    const next = aheadCompetitions(mains, now)[0]
    const seasons = mains.flatMap((season): RowSeason[] => {
      const status = competitionStatus(season.content, now)
      const winner = status === "FINISHED" ? (competitionChampion(season)?.winner ?? null) : null
      return winner || season === next ? [{ view: season, winner, status }] : []
    })
    return { key, view, holder: won ? view.id : null, seasons }
  })
  const played = rows.flatMap(({ seasons }) => seasons.map(({ view }) => yearOf(view)))
  // A season of next year opens no column before its year does: the page tells of it over the board.
  const last = Math.min(new Date(now).getFullYear(), Math.max(0, ...played))
  const years = Array.from({ length: span }, (_, at) => last - at)
  return {
    years,
    rows: rows
      .map(({ seasons, ...row }): CircuitRow => ({
        ...row,
        years: years.map((year) => seasons.filter(({ view }) => yearOf(view) === year)),
      }))
      .filter((row) => row.years.some((seasons) => seasons.length)),
  }
}
