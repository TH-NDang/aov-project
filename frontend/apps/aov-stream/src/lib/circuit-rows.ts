import type { CompetitionView } from "@aov/community-contracts"
import { competitionChampion, type ChampionTeam } from "./champion-model.ts"
import { byRecency, competitionStatus, firstDay, isOver, type CompetitionStatus } from "./competition-model.ts"
import { aheadCompetitions, seasonRows } from "./directory-model.ts"

const DAY = 86_400_000
const TIERS = ["S", "A", "B", "C", "D"]

/** Which circuit a competition belongs to, or an empty text for one outside any. */
const circuitKey = ({ content }: CompetitionView) => content.circuit?.id || content.plan.circuit || ""

const tierRank = (view: CompetitionView) => {
  const rank = TIERS.indexOf(view.content.tournament.tier ?? "")
  return rank < 0 ? TIERS.length : rank
}

/** Competitions by circuit, each list newest first, the circuits in the order of their newest season. */
function byCircuit(views: CompetitionView[]) {
  const circuits = new Map<string, CompetitionView[]>()
  for (const view of [...views].sort(byRecency)) {
    const key = circuitKey(view)
    circuits.set(key, [...(circuits.get(key) ?? []), view])
  }
  return circuits
}

/** The key a team is told from others by, where a winner may be recorded by its name alone. */
export const winnerKey = (winner: ChampionTeam) => winner.id ?? winner.name.toLocaleLowerCase()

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
    const holder = winnerKey(held.winner!)
    banners.push({
      key,
      view: held.view,
      won: true,
      titles: seasons.filter((season) => winnerKey(season.winner!) === holder).length,
      next,
    })
  }
  return banners
    .map((banner, at) => ({ banner, at, rank: tierRank(banner.view) }))
    .sort((a, b) => a.rank - b.rank || a.at - b.at)
    .slice(0, most)
    .map(({ banner }) => banner)
}

/** One season of a circuit in its row: who won it, or none while it is on, still ahead, called off or not known. */
export type RowSeason = { view: CompetitionView; winner: ChampionTeam | null; status: CompetitionStatus | null }
/** A circuit over some years, with its seasons of each; `holder` is the season whose champion holds the title. */
export type CircuitRow = { key: string; view: CompetitionView; holder: string | null; years: RowSeason[][] }

/** The year a season belongs to: the one it is named for, else the one it starts in. */
export const yearOf = (view: CompetitionView) =>
  view.content.tournament.year ?? Number(firstDay(view)?.slice(0, 4) ?? 0)

/** Every season of a circuit, newest first: those over, with their champion if one won, and the one on now or next. */
function rowSeasons(mains: CompetitionView[], now: number) {
  const next = aheadCompetitions(mains, now)[0]
  return mains.flatMap((view): RowSeason[] => {
    const status = competitionStatus(view.content, now)
    if (isOver(status)) return [{ view, winner: competitionChampion(view)?.winner ?? null, status }]
    return view === next ? [{ view, winner: null, status }] : []
  })
}

/** The newest year of a table. A season of next year opens no column before its year does: the page tells of it apart. */
const lastYear = (seasons: RowSeason[], now: number) =>
  Math.min(new Date(now).getFullYear(), Math.max(0, ...seasons.map(({ view }) => yearOf(view))))

const byYear = (seasons: RowSeason[], years: number[]) =>
  years.map((year) => seasons.filter(({ view }) => yearOf(view) === year))

/**
 * The main circuits over the last `span` years, the newest year first, in the order of their banners: of each year its
 * seasons newest first, those that are over with their champion and the one on now or next without, so the two are
 * never told in one place. A circuit with nothing in these years, such as one that begins next year, takes no line from
 * the `most` there are.
 */
export function circuitRows(views: CompetitionView[], { span = 3, most = 6, now = Date.now() } = {}) {
  const circuits = byCircuit(views)
  const rows = championBanners(views, { now, most: Infinity }).map(({ key, view, won }) => {
    const mains = seasonRows(circuits.get(key)!).flatMap((row) => (row.part ? [] : [row.view]))
    const seasons = rowSeasons(mains, now).filter(({ winner, status }) => winner || !isOver(status))
    return { key, view, holder: won ? view.id : null, seasons }
  })
  const last = lastYear(
    rows.flatMap(({ seasons }) => seasons),
    now,
  )
  const years = Array.from({ length: span }, (_, at) => last - at)
  return {
    years,
    rows: rows
      .map(({ seasons, ...row }): CircuitRow => ({ ...row, years: byYear(seasons, years) }))
      .filter((row) => row.years.some((seasons) => seasons.length))
      .slice(0, most),
  }
}

/**
 * Circuits that go from region to region, those of one region, the lower leagues with events held once, and all that
 * were not played over the last `RECENT` years. The data alone tells them apart, so a new circuit finds its own place.
 */
export type HistoryGroup = { kind: "international" | "regional" | "other" | "past"; rows: HistoryRow[] }
/** `region` is where a circuit is held, or null for one that goes from region to region. */
export type HistoryRow = CircuitRow & { region: string | null }
export type TeamTitles = { key: string; team: ChampionTeam; count: number }

/** How many years a circuit stays with those still played after its latest season. */
const RECENT = 3
/** Ways into an event, and matches for show, are read on the page of their event. */
const ASIDE = ["QUALIFIER", "SHOWMATCH", "SOLO"]

const begun = ({ content }: CompetitionView, now: number) => {
  const status = competitionStatus(content, now)
  return status === "ONGOING" || isOver(status)
}

/**
 * Every circuit over every year it was played, the newest year first, the circuit with the most seasons leading its
 * group; and the teams by how many of these seasons they won, those with two titles or more.
 */
export function circuitHistory(views: CompetitionView[], { now = Date.now() } = {}) {
  const holders = new Set(
    championBanners(views, { now, most: Infinity }).flatMap(({ won, view }) => (won ? [view.id] : [])),
  )
  const rows = [...byCircuit(views)].flatMap(([key, list]) => {
    const mains = seasonRows(list).flatMap(({ view, part }) =>
      part || ASIDE.includes(view.content.tournament.competitionType ?? "") ? [] : [view],
    )
    // Events outside any circuit stand for themselves, once they have begun: until then the calendar tells of them.
    const lines = key
      ? [{ key, mains }]
      : mains.filter((view) => begun(view, now)).map((view) => ({ key: view.id, mains: [view] }))
    return lines
      .map((line) => ({ ...line, seasons: rowSeasons(line.mains, now) }))
      .filter((line) => line.seasons.length)
  })
  const all = rows.flatMap(({ seasons }) => seasons)
  const last = lastYear(all, now)
  const first = Math.min(last, ...all.map(({ view }) => yearOf(view)).filter((year) => year > 0))
  const years = last ? Array.from({ length: last - first + 1 }, (_, at) => last - at) : []
  const kindOf = (mains: CompetitionView[], newest: CompetitionView, regions: number): HistoryGroup["kind"] => {
    if (yearOf(newest) <= last - RECENT) return "past"
    if (mains.length < 2) return "other"
    if (regions > 1) return "international"
    return Math.min(...mains.map(tierRank)) <= TIERS.indexOf("A") ? "regional" : "other"
  }
  const lines = rows
    .map(({ key, mains, seasons }) => {
      const regions = [...new Set(mains.flatMap(({ content }) => content.tournament.region || []))]
      const row: HistoryRow = {
        key,
        view: seasons[0]!.view,
        holder: seasons.find(({ view }) => holders.has(view.id))?.view.id ?? null,
        years: byYear(seasons, years),
        region: regions.length === 1 ? regions[0]! : null,
      }
      return { kind: kindOf(mains, seasons[0]!.view, regions.length), played: seasons.length, row }
    })
    .sort((a, b) => b.played - a.played)
  const kinds: HistoryGroup["kind"][] = ["international", "regional", "other", "past"]
  const titles = new Map<string, TeamTitles>()
  // The newest win comes first, so a team keeps the name and the logo it has now.
  for (const { winner } of all.sort((a, b) => byRecency(a.view, b.view))) {
    if (!winner) continue
    const key = winnerKey(winner)
    titles.set(key, { key, team: titles.get(key)?.team ?? winner, count: (titles.get(key)?.count ?? 0) + 1 })
  }
  return {
    years,
    groups: kinds
      .map((kind): HistoryGroup => ({ kind, rows: lines.flatMap((line) => (line.kind === kind ? [line.row] : [])) }))
      .filter(({ rows }) => rows.length),
    titles: [...titles.values()].filter(({ count }) => count > 1).sort((a, b) => b.count - a.count),
  }
}
