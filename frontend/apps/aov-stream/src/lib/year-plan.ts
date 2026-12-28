import type { CompetitionView, Division } from "@aov/community-contracts"
import { eventSpan } from "@aov/community-contracts/event-dates"
import { COMPETITIVE_REGIONS } from "@aov/community-contracts/qualification"
import { isEnglishLocale, localeText } from "@aov/ui/lib/locale-text"
import { currentTimeZone, dayKeyInZone } from "@aov/ui/lib/time-zone"
import { competitionChampion, type ChampionTeam } from "./champion-model.ts"
import { isArea } from "./competition-filters.ts"
import { competitionStatus, isOver, type CompetitionStatus } from "./competition-model.ts"
import { eventFamilies } from "./event-families.ts"
import type { OtherGame, OtherGameEvent } from "./other-games.ts"
import { seasonOfYear, shortCompetitionName } from "./season-name.ts"

/** A letter of a name, and the picture beside it, in months of the calendar as a page at its widest draws them. */
const LETTER = 0.085
const PICTURE = 0.5
/** The line under it: its days in smaller letters, after the tag of another game and the word of each division. */
const DAYS = 0.85
const GAME = 0.6
const DIVISION: Record<Division, number> = { MEN: 0.6, WOMEN: 0.7, OPEN: 0.85 }
const TIERS = ["S", "A", "B", "C", "D"]

/** What the calendar reads of an event: a competition, or what is known of a tournament of another game. */
type EventView = { id: string; content: Pick<CompetitionView["content"], "tournament" | "circuit"> }

/**
 * A main event on the calendar of a year. Places are counted in months from 1 January: 0 is that day, 1.5 the middle of
 * February, 12 the end of the year. `from` and `until` are when it is played; `room` is what its name takes as well.
 */
export type YearEvent = {
  view: EventView
  /** The other game it is of. The site has no page of such an event. */
  game: OtherGame | null
  /** The region whose league it is, null for an international event. */
  region: string | null
  /** Its qualifiers, wildcards and other parts, in playing order. */
  parts: CompetitionView[]
  /** Whom it is for, then its parts where they differ: an open event may hold a women's one. Empty while not said. */
  divisions: Division[]
  from: number
  until: number
  room: { from: number; until: number }
  /** False for an event known by its months alone. */
  exact: boolean
  status: CompetitionStatus | null
  winner: ChampionTeam | null
}

/** The events of one region side by side, none over another in its lane. */
export type YearLine = { region: string | null; lanes: YearEvent[][] }

export type YearPlan = {
  year: number
  lines: YearLine[]
  /** Whether an event of it is known by its months alone. */
  expected: boolean
  /** Where today is, null in another year. */
  today: number | null
  /** Whether anything of it has not begun yet. */
  ahead: boolean
}

/** Where a day stands in a year, by the months before it and the share of its own month; the end of the day for `end`. */
function placeOf(day: string, year: number, end = false) {
  const [of, month, date] = day.split("-").map(Number)
  if (of! < year) return 0
  if (of! > year) return 12
  return month! - 1 + (date! - (end ? 0 : 1)) / new Date(Date.UTC(year, month!, 0)).getUTCDate()
}

/**
 * The region whose league an event is, from its circuit. The region an event itself is recorded with is where it is held,
 * which is a host country for an international event: the top tier and an area of several countries tell those.
 */
function leagueRegion({ content: { circuit, tournament } }: EventView) {
  if (circuit?.region) return circuit.region
  const { region, tier } = tournament
  return region && tier !== "S" && !isArea(region) ? region : null
}

const tierRank = ({ content }: EventView) => {
  const rank = TIERS.indexOf(content.tournament.tier ?? "")
  return rank < 0 ? TIERS.length : rank
}

const divisionsOf = (view: EventView, parts: CompetitionView[]) => {
  const [own, ...others] = [view, ...parts].map(({ content }) => content.tournament.division)
  return own ? [...new Set([own, ...others.flatMap((division) => division ?? [])])] : []
}

/** The months a name takes beside its picture: two events of one lane never stand closer than that. */
const nameRoom = ({ view, divisions, game }: Pick<YearEvent, "view" | "divisions" | "game">, year: number) =>
  PICTURE +
  Math.max(
    LETTER * seasonOfYear(shortCompetitionName(view), year).length,
    divisions.length || game
      ? DAYS + divisions.reduce((sum, division) => sum + DIVISION[division], game ? GAME : 0)
      : 0.6,
  )

/** What an event is before it is laid on a year. */
type Listed = Pick<YearEvent, "view" | "game" | "parts" | "status" | "winner">

function listed(view: CompetitionView, parts: CompetitionView[], now: number): Listed {
  const status = competitionStatus(view.content, now)
  const winner = status === "FINISHED" ? (competitionChampion(view)?.winner ?? null) : null
  return { view, game: null, parts, status, winner }
}

const listedElsewhere = ({ game, tournament }: OtherGameEvent): Listed => ({
  view: { id: tournament.code, content: { tournament } },
  game,
  parts: [],
  status: "ANNOUNCED",
  winner: null,
})

function yearEvent(event: Listed, year: number): YearEvent | null {
  const { view, parts } = event
  const span = eventSpan(view.content.tournament)
  if (!span || Number(span.from.slice(0, 4)) > year || Number(span.until.slice(0, 4)) < year) return null
  const from = placeOf(span.from, year)
  const until = placeOf(span.until, year, true)
  // Late in the year the name runs back from the event instead of on into the next year.
  const divisions = divisionsOf(view, parts)
  const named = nameRoom({ ...event, divisions }, year)
  const start = Math.min(from, 12 - named)
  return {
    ...event,
    region: leagueRegion(view),
    divisions,
    from,
    until,
    room: { from: start, until: Math.max(until, start + named) },
    exact: span.exact,
  }
}

/** Events in lanes, each in the first with room for it: the highest tiers first, which keeps the main ones together. */
function lanesOf(events: YearEvent[]) {
  const lanes: YearEvent[][] = []
  for (const event of [...events].sort((a, b) => tierRank(a.view) - tierRank(b.view) || a.from - b.from)) {
    const free = lanes.find((lane) =>
      lane.every(({ room }) => room.until <= event.room.from || room.from >= event.room.until),
    )
    if (free) free.push(event)
    else lanes.push([event])
  }
  return lanes.map((lane) => lane.sort((a, b) => a.from - b.from))
}

const regionRank = (region: string | null) => {
  if (!region) return -1
  const rank = COMPETITIVE_REGIONS.findIndex((known) => known === region)
  return rank < 0 ? COMPETITIVE_REGIONS.length : rank
}

/**
 * The years with events that are on or still to come, each with every main event of it: those over keep their champion.
 * An event that was called off, or has neither a day nor a month, is on no calendar. The tournaments `elsewhere`, of
 * other games, join a year that has events of its own.
 */
export function yearPlans(views: CompetitionView[], now = Date.now(), elsewhere: OtherGameEvent[] = []): YearPlan[] {
  const today = dayKeyInZone(now, currentTimeZone())
  const families = eventFamilies(views, (view) => view).filter(
    ({ head }) => competitionStatus(head.content, now) !== "CANCELLED",
  )
  const years = new Set<number>()
  for (const { head } of families) {
    const span = eventSpan(head.content.tournament)
    if (!span || span.until < today || isOver(competitionStatus(head.content, now))) continue
    for (let year = Number(span.from.slice(0, 4)); year <= Number(span.until.slice(0, 4)); year++)
      if (year >= Number(today.slice(0, 4))) years.add(year)
  }
  const all = [...families.map(({ head, parts }) => listed(head, parts, now)), ...elsewhere.map(listedElsewhere)]
  return [...years].sort().map((year) => {
    const events = all.flatMap((event) => yearEvent(event, year) ?? [])
    const regions = [...new Set(events.map(({ region }) => region))]
    return {
      year,
      lines: regions
        .sort((a, b) => regionRank(a) - regionRank(b))
        .map((region) => ({ region, lanes: lanesOf(events.filter((event) => event.region === region)) })),
      expected: events.some(({ exact }) => !exact),
      today: today.startsWith(`${year}-`) ? placeOf(today, year) : null,
      ahead: events.some(({ view }) => eventSpan(view.content.tournament)!.from > today),
    }
  })
}

/** When an event is on, for a calendar that names the year itself: "Feb 28 – May 10", or "Feb – Apr" by its months alone. */
export function yearEventDays({ view, exact }: YearEvent, locale: string) {
  const english = isEnglishLocale(locale)
  const written = new Intl.DateTimeFormat(locale, {
    month: english ? "short" : "numeric",
    ...(exact ? { day: "numeric" } : {}),
    timeZone: "UTC",
  })
  const { from, until } = eventSpan(view.content.tournament)!
  const [start, end] = [from, until].map((day) => written.format(Date.parse(`${day}T00:00:00Z`)))
  const words = start === end ? start! : `${start} – ${end}`
  return exact ? words : localeText(locale)(`Tháng ${words}`, `${words}`)
}

/** The year the calendar opens on: the first with something still to begin, else the last there is. */
export const openingYear = (plans: YearPlan[]) => (plans.find(({ ahead }) => ahead) ?? plans.at(-1))?.year ?? null

export type YearMonth = { month: number; events: YearEvent[]; over: boolean }

/**
 * The same events by the month each begins in, the international ones first; `over` once all of them are, or should be by
 * their dates.
 */
export function yearMonths({ lines, today }: YearPlan): YearMonth[] {
  const months = new Map<number, YearEvent[]>()
  for (const event of lines.flatMap(({ lanes }) => lanes.flat())) {
    const month = Math.min(11, Math.floor(event.from)) + 1
    months.set(month, [...(months.get(month) ?? []), event])
  }
  return [...months]
    .sort(([a], [b]) => a - b)
    .map(([month, events]) => ({
      month,
      events,
      over: events.every(({ status, until }) => isOver(status) || (today != null && until <= today)),
    }))
}
