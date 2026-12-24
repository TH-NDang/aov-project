import type { ProfileHistory, ReferenceName, TeamContent } from "@aov/community-contracts"
import { foldSearchText } from "@aov/ui/lib/search-text"
import type { PlayerSeason } from "../../../lib/participant-model.ts"
import { bestPlace, isQualifier, type AchievementGroup, type CompetitionLinks } from "./profile-records-model.ts"

const DAY = 86_400_000
/**
 * How long, in days, someone may be away from a team and still be on the same run with it: a break between two seasons,
 * or a tournament for the national team. A whole season with another team is longer.
 */
const AWAY = 245
/** A run that ended longer ago than this, in days, is not where someone is now. */
const RECENT = 365

const fold = (value: string) => foldSearchText(value).trim()

/** Words that say what someone did for a team, folded; anything else in their place names the team itself. */
const JOB =
  /\b(huan luyen vien|hlv|coach|quan ly|manager|phan tich|analyst|tro ly|assistant|binh luan|caster|commentator|dan chuong trinh|host|trong tai|referee|doi truong|captain|du bi|substitute|doi hinh chinh|di rung|duong|tro thu)\b/

export type CareerTeam = {
  name: string
  /** The team's community page, as the record links it. */
  pageId?: string
  /** The registered team, where the site knows it. */
  teamId?: string
  /** The team as a published competition shows it: its logo and short name. */
  content?: TeamContent
}

export type CareerStep = {
  key: string
  /** The competition as this site names it, or as the record does. */
  name: string
  /** The published competition it opens. */
  competitionId?: string
  startsOn?: string | null
  endsOn?: string | null
  year: number | null
  /** What they did there, where the record says more than the team. */
  role: string | null
  /** The place their team took: "1", "3-4". */
  place: string | null
  /** Where the record has the step from. */
  sourceUrl?: string | null
}

/** One run with one team, its competitions the latest first; `team` is null for steps that name none. */
export type CareerStint = {
  key: string
  team: CareerTeam | null
  from: number | null
  to: number | null
  steps: CareerStep[]
}

type Step = CareerStep & { team: CareerTeam | null; start: number; end: number }

/** The team and the job a step of the record names: "Event · Team" with the job beside it, or the team in its place. */
function partyOf(item: ProfileHistory, player: boolean) {
  const [event = item.title, ...rest] = item.title.split(" · ")
  const role = item.role?.split(" · ").join(", ") || null
  const party = rest.join(", ")
  if (party) return { event, team: party, role }
  const team = !!role && !JOB.test(fold(role)) && (player || !!item.relatedPageId)
  return team ? { event, team: role, role: null } : { event, team: null, role }
}

const yearIn = (words: string) => Number(words.match(/\b20\d\d\b/)?.[0]) || null

/** When a step was: its days, or the end of the year its name gives; null where it says neither. */
function spanOf(startsOn: string | null | undefined, endsOn: string | null | undefined, year: number | null) {
  const start = Date.parse(startsOn || endsOn || "") || (year ? Date.UTC(year, 11, 1) : 0)
  const end = Date.parse(endsOn || startsOn || "") || (year ? Date.UTC(year, 11, 31) : 0)
  return { start, end }
}

/** The place the achievements of the page give for a competition, by its id or by its name on its last day. */
function placeIn(groups: AchievementGroup[], id: string | null | undefined, event: string, endsOn?: string | null) {
  const group = groups.find(
    (one) =>
      (!!id && (one.key === id || one.competitionId === id)) ||
      (!!endsOn && one.date?.slice(0, 10) === endsOn.slice(0, 10) && fold(one.title) === fold(event)),
  )
  return group ? bestPlace(group.ranks) : null
}

/**
 * The teams of a career, the latest first, each with the competitions played for it. The record of the page comes
 * together with the competitions published here: they add the seasons the record lacks, the days, the places and the
 * logos. `links` finds the competition a step opens, `groups` are the achievements of the page, and `teamsByPage` tells
 * the team behind each team page the record links.
 */
export function careerStints({
  history,
  teamsByPage = {},
  seasons = [],
  links,
  groups = [],
  player,
}: {
  history: ProfileHistory[]
  teamsByPage?: Record<string, string>
  seasons?: PlayerSeason[]
  links: CompetitionLinks
  groups?: AchievementGroup[]
  /** Whether the page is a player's, whose record names the team where another page names the job. */
  player: boolean
}): CareerStint[] {
  const teams = new Map<string, CareerTeam>()
  const teamNamed = (name: string, more: Partial<CareerTeam> = {}) => {
    const known = teams.get(fold(name)) ?? { name }
    teams.set(fold(name), Object.assign(known, more))
    return known
  }
  const registeredBy = ({ relatedPageId }: ProfileHistory): Partial<CareerTeam> => {
    if (!relatedPageId) return {}
    const teamId = teamsByPage[relatedPageId]
    return teamId ? { pageId: relatedPageId, teamId } : { pageId: relatedPageId }
  }
  const steps = history.map((item, index): Step => {
    const { event, team, role } = partyOf(item, player)
    const id = item.tournamentId || links.find(event, item.startsOn, item.endsOn)
    const season = id ? seasons.find(({ view }) => view.id === id) : undefined
    const tournament = season?.view.content.tournament
    const startsOn = item.startsOn || tournament?.startsOn
    const endsOn = item.endsOn || tournament?.endsOn
    const year = Number((startsOn || endsOn)?.slice(0, 4)) || tournament?.year || yearIn(event)
    return {
      key: `${index}`,
      name: links.name(id) ?? event,
      competitionId: links.name(id) ? id : undefined,
      startsOn,
      endsOn,
      year,
      role,
      place: placeIn(groups, id, event, endsOn),
      sourceUrl: item.sourceUrl,
      team: team ? teamNamed(team, registeredBy(item)) : null,
      ...spanOf(startsOn, endsOn, year),
    }
  })
  for (const season of seasons) {
    if (!season.team || !season.teamId) continue
    const { id, content } = season.view
    const { tournament } = content
    const told = steps.filter(
      (step) =>
        step.competitionId === id ||
        (!!tournament.startsOn && step.startsOn === tournament.startsOn && step.endsOn === tournament.endsOn),
    )
    // Someone who changed teams within a competition has a step for each; the place is the one of the team at its end.
    const own = told.length > 1 ? told.find((step) => step.team && sameTeam(step.team, season.team!)) : told[0]
    for (const step of told) if (step !== own) step.place = null
    if (own) {
      own.competitionId = id
      own.name = tournament.name
      own.place ??= season.place
      if (own.team) Object.assign(own.team, { teamId: season.teamId, content: own.team.content ?? season.team })
      continue
    }
    const year = tournament.year ?? (Number(tournament.startsOn?.slice(0, 4)) || yearIn(tournament.name))
    const registered = [...teams.values()].find((team) => team.teamId === season.teamId)
    steps.push({
      key: id,
      name: tournament.name,
      competitionId: id,
      startsOn: tournament.startsOn,
      endsOn: tournament.endsOn,
      year,
      role: null,
      place: season.place,
      team: registered ?? teamNamed(season.team.name, { teamId: season.teamId, content: season.team }),
      ...spanOf(tournament.startsOn, tournament.endsOn, year),
    })
  }
  return stintsOf(steps)
}

const sameTeam = (team: CareerTeam, content: TeamContent) =>
  [content.name, content.shortName].some((name) => !!name && fold(name) === fold(team.name))

/** Steps as runs with one team: a run goes on while the time away from the team is short (`AWAY`). */
function stintsOf(steps: Step[]): CareerStint[] {
  const stints: (CareerStint & { start: number })[] = []
  for (const { team, start, end, ...step } of [...steps].sort((a, b) => b.start - a.start || b.end - a.end)) {
    const latest = stints.at(-1)
    const run = stints.filter((stint) => stint.team === team).at(-1)
    const goesOn = !!run && (run === latest || !start || run.start - end < AWAY * DAY)
    if (!goesOn) {
      stints.push({ key: step.key, team, from: step.year, to: step.year, steps: [step], start })
      continue
    }
    run.steps.push(step)
    run.from = step.year ?? run.from
    run.to ??= step.year
    run.start = start || run.start
  }
  return stints.map(({ start: _, ...stint }) => stint)
}

/** The latest steps of a career, still in their runs. */
export function latestSteps(stints: CareerStint[], count: number): CareerStint[] {
  let left = count
  return stints.flatMap((stint) => {
    const steps = stint.steps.slice(0, left)
    left -= steps.length
    return steps.length ? [{ ...stint, steps }] : []
  })
}

/** The team of a career's latest run, while it is recent enough to be where they are now. */
export function currentTeam(stints: CareerStint[], now: number): CareerTeam | null {
  const latest = stints.find((stint) => stint.team)
  const step = latest?.steps[0]
  if (!latest || !step) return null
  return now - spanOf(step.startsOn, step.endsOn, step.year).end < RECENT * DAY ? latest.team : null
}

/** The registered team a career names, found by its name among those the site publishes. */
export function teamReference(names: readonly ReferenceName[], team: CareerTeam): ReferenceName | undefined {
  const asked = fold(team.name)
  const teams = names.filter((item) => item.kind === "TEAM")
  return (
    teams.find((item) => item.id === team.teamId) ??
    teams.find((item) => fold(item.name) === asked) ??
    teams.find((item) => item.aliases?.some((alias) => fold(alias) === asked))
  )
}

/**
 * Where a career's team opens. A team opens where the site has it, which is not its page while nobody published that
 * one; a team the site shows nowhere opens nothing.
 */
export function teamPath(team: CareerTeam, known: ReferenceName | undefined): string | null {
  if (known) return known.path
  return team.pageId && !team.teamId ? `/pages/${team.pageId}` : null
}

/** How many first, second and third places a run holds, in that order, qualifiers aside. */
export const medalsOf = (steps: Pick<CareerStep, "name" | "place">[]) =>
  ["1", "2", "3"].map((place) => steps.filter((step) => step.place === place && !isQualifier(step.name)).length)
