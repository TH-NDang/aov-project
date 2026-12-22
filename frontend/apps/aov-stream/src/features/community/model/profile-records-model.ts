import type { CompetitionView, ProfileAchievement, ProfileHistory, ReferenceName } from "@aov/community-contracts"
import {
  achievementRank,
  compareAchievementRanks,
  readStanding,
  type AchievementStanding,
} from "@aov/community-contracts/achievements"
import { foldSearchText } from "@aov/ui/lib/search-text"

const fold = (value: string) => foldSearchText(value).trim()

/**
 * Finds the published competition a record of a page speaks of, so its name can open it. Records carry a competition's
 * id only sometimes; a career step names it, and is matched by that name or by sharing both its dates with exactly
 * one competition the page took part in. `published` names every competition the site has, so that a record opens one
 * the page's own answers do not hold.
 */
export function competitionLinks(views: CompetitionView[], published: readonly ReferenceName[] = []) {
  const named = [
    ...published.flatMap(({ kind, id, name }) => (kind === "COMPETITION" ? [{ id, name }] : [])),
    ...views.map(({ id, content }) => ({ id, name: content.tournament.name })),
  ]
  const names = new Map(named.map(({ id, name }) => [id, name]))
  const byName = new Map(named.map(({ id, name }) => [fold(name), id]))
  const byDates = new Map<string, string | null>()
  for (const view of views) {
    const { startsOn, endsOn } = view.content.tournament
    if (!startsOn || !endsOn) continue
    const key = `${startsOn.slice(0, 10)}|${endsOn.slice(0, 10)}`
    byDates.set(key, byDates.has(key) ? null : view.id)
  }
  return {
    /** The published name of a competition, when it is published. */
    name: (id?: string | null) => (id ? names.get(id) : undefined),
    find: (title: string, startsOn?: string | null, endsOn?: string | null) =>
      byName.get(fold(title)) ??
      (startsOn && endsOn ? (byDates.get(`${startsOn.slice(0, 10)}|${endsOn.slice(0, 10)}`) ?? undefined) : undefined),
  }
}

export type CompetitionLinks = ReturnType<typeof competitionLinks>

export type AchievementGroup = {
  key: string
  title: string
  competitionId?: string
  date?: string | null
  /** The places taken in it, as the record words them. */
  placements: string[]
  /** The rank of every place in the group, stored or read from its wording. */
  ranks: AchievementStanding[]
  /** The individual awards won in it, titled as the record titles them. */
  awards: string[]
  sourceUrl?: string | null
}

/** The best place among those taken, as a badge writes it: "1", or "5–8" where it is shared; null without one. */
export function bestPlace(ranks: readonly AchievementStanding[]) {
  const best = [...ranks].sort(compareAchievementRanks)[0]
  return best ? (best.placeTo ? `${best.place}–${best.placeTo}` : String(best.place)) : null
}

const newestFirst = (groups: AchievementGroup[]) =>
  [...groups].sort((a, b) => (b.date || "").localeCompare(a.date || ""))

/** Whether two groups hold the same place, taken on the same day. */
const sameResult = (one: AchievementGroup, other: AchievementGroup) =>
  !!one.date &&
  one.date.slice(0, 10) === other.date?.slice(0, 10) &&
  one.ranks.some((rank) => other.ranks.some((another) => another.place === rank.place))

/**
 * A page's placements and awards, one entry per competition and newest first. Sources often list the same result
 * twice, under the competition's English and Vietnamese names: an id shared by both makes them one, and so does the
 * same place on the same day where only one of them has an id.
 */
export function achievementGroups(items: ProfileAchievement[], links: CompetitionLinks): AchievementGroup[] {
  const groups = new Map<string, AchievementGroup>()
  for (const item of items) {
    const key = item.tournamentId || `${fold(item.title)}|${item.date || ""}`
    const group = groups.get(key) ?? {
      key,
      title: links.name(item.tournamentId) || item.title,
      competitionId: links.name(item.tournamentId) ? item.tournamentId! : undefined,
      date: item.date,
      placements: [],
      ranks: [],
      awards: [],
      sourceUrl: item.sourceUrl,
    }
    const rank = achievementRank(item)
    const told = rank === "AWARD" ? group.awards : group.placements
    if (!told.includes(item.placement)) told.push(item.placement)
    if (rank !== "AWARD") group.ranks.push(rank)
    if ((item.date || "") > (group.date || "")) group.date = item.date
    groups.set(key, group)
  }
  const identified = new Set(items.flatMap((item) => item.tournamentId ?? []))
  const all = [...groups.values()]
  return newestFirst(
    all.filter(
      (group) =>
        identified.has(group.key) || !all.some((other) => identified.has(other.key) && sameResult(group, other)),
    ),
  )
}

/** A place a page took in a published competition, as its table or its final gives it. */
export type PublishedPlace = { view: CompetitionView; place: string | null }

/** Places below the fourth are no achievement a page would show. */
const LAST_PLACE = 4

/** The same words in any order are the same competition: "GCS 2026 Spring" and "GCS Spring 2026". */
const wordsOf = (title: string) => fold(title).split(" ").filter(Boolean).sort().join(" ")

/**
 * The record of a page with what published competitions add to it: a result the record does not hold yet becomes an
 * entry of its own, worded by `word`, and one it does hold opens its competition. Qualifiers and the other parts of a
 * competition add nothing.
 */
export function withPublishedPlaces(
  groups: AchievementGroup[],
  places: PublishedPlace[],
  word: (place: string) => string,
): AchievementGroup[] {
  const merged = groups.map((group) => ({ ...group }))
  for (const { view, place } of places) {
    const { tournament } = view.content
    const standing = place ? readStanding(place) : null
    if (!standing || standing.place > LAST_PLACE) continue
    if (tournament.parentTournamentId || tournament.competitionType === "QUALIFIER") continue
    const endsOn = tournament.endsOn?.slice(0, 10)
    const known = merged.find(
      (group) =>
        group.competitionId === view.id ||
        group.key === view.id ||
        wordsOf(group.title) === wordsOf(tournament.name) ||
        (!!endsOn && group.date?.slice(0, 10) === endsOn && group.ranks.some((rank) => rank.place === standing.place)),
    )
    if (known) {
      known.competitionId ??= view.id
      known.title = tournament.name
      // A record that keeps only the awards won there lacks the place the team took.
      if (!known.ranks.length) {
        known.ranks = [standing]
        known.placements = [word(place!)]
      }
    } else
      merged.push({
        key: view.id,
        title: tournament.name,
        competitionId: view.id,
        date: endsOn ?? null,
        placements: [word(place!)],
        ranks: [standing],
        awards: [],
      })
  }
  return newestFirst(merged)
}

/** A competition whose name says it only leads to another one. */
const QUALIFIER = /\b(qualifiers?|road to|vong loai|vong thang hang)\b/

/** Whether a competition only leads to another one, so that a place in it is no honour. */
export const isQualifier = (title: string) => QUALIFIER.test(fold(title))

/** Whether a group holds a place nobody shares, and not of a qualifier. */
const holdsPlace = (group: AchievementGroup, place: number) =>
  !isQualifier(group.title) && group.ranks.some((rank) => rank.place === place && !rank.placeTo)

/** Whether a group holds a title. */
export const isTitle = (group: AchievementGroup) => holdsPlace(group, 1)

/** How many titles, second and third places the groups hold, qualifiers aside, and how many awards. */
export const honourTally = (groups: AchievementGroup[]) => ({
  medals: [1, 2, 3].map((place) => groups.filter((group) => holdsPlace(group, place)).length),
  awards: groups.reduce((sum, group) => sum + group.awards.length, 0),
})

/** What a page won in one year; no year for results nobody dated. */
export type AchievementYear = { year: string | null; groups: AchievementGroup[] }

/**
 * Achievements by the year they were won, the latest first and undated ones last. A result without a day takes the year
 * its competition is named by.
 */
export function achievementYears(groups: readonly AchievementGroup[]): AchievementYear[] {
  const years = new Map<string, AchievementGroup[]>()
  for (const group of groups) {
    const year = group.date?.slice(0, 4) || /\b20\d\d\b/.exec(group.title)?.[0] || ""
    years.set(year, [...(years.get(year) ?? []), group])
  }
  return [...years]
    .sort(([one], [other]) => other.localeCompare(one))
    .map(([year, held]) => ({ year: year || null, groups: held }))
}

/**
 * A page's history without the steps its sources repeat: the same dates and the same role under a competition's
 * English and Vietnamese names are one step, kept in the form that names its page.
 */
export function distinctHistory(items: ProfileHistory[]) {
  const seen = new Map<string, ProfileHistory>()
  const steps: ProfileHistory[] = []
  for (const item of items) {
    const key = item.startsOn && item.endsOn ? `${item.startsOn}|${item.endsOn}|${fold(item.role || "")}` : null
    const earlier = key ? seen.get(key) : undefined
    if (!earlier) {
      if (key) seen.set(key, item)
      steps.push(item)
    } else if (!earlier.relatedPageId && item.relatedPageId) {
      steps[steps.indexOf(earlier)] = item
      seen.set(key!, item)
    }
  }
  return steps
}
