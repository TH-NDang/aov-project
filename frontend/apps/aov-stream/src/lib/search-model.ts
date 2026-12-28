import type { CompetitionView } from "@aov/community-contracts"
import { foldSearchText } from "@aov/ui/lib/search-text"
import { byRecency, competitionStatus, isOver } from "./competition-model.ts"
import { aheadCompetitions } from "./directory-model.ts"
import { gameNames } from "./other-games.ts"
import { competitionNames } from "./season-name.ts"
import { searchKey } from "./search-key.ts"
import { competitionSearches } from "./search-vocabulary.ts"

export { searchKey }

/**
 * How well names answer a search, as the server ranks its lists (V065 of the community service): 0 one of them is it,
 * 1 one starts with it, 2 it starts a word inside one, 3 every word of it starts a word of them in any order, 4 every
 * word is inside them or it is with the spaces of both left out, 5 the server found it by a name or a spelling not
 * shown here, 6 none. A search of one or two letters counts only as a whole name or the start of one.
 */
export type MatchRank = 0 | 1 | 2 | 3 | 4 | 5 | 6
/** What the server found without a reason the names shown give, such as an alias or a close spelling. */
export const FOUND_ELSEWHERE = 5 satisfies MatchRank
export const NO_MATCH = 6 satisfies MatchRank

export function matchRank(names: readonly (string | null | undefined)[], search: string): MatchRank {
  const key = searchKey(search)
  if (!key) return NO_MATCH
  const keys = names.filter((name): name is string => !!name).map(searchKey)
  if (keys.includes(key)) return 0
  if (keys.some((name) => name.startsWith(key))) return 1
  if (key.length < 3) return NO_MATCH
  if (keys.some((name) => name.includes(` ${key}`))) return 2
  const words = key.split(" ")
  if (words.every((word) => keys.some((name) => name.startsWith(word) || name.includes(` ${word}`)))) return 3
  const joined = key.replaceAll(" ", "")
  if (
    words.every((word) => keys.some((name) => name.includes(word))) ||
    keys.some((name) => name.replaceAll(" ", "").includes(joined))
  )
    return 4
  return NO_MATCH
}

/** The best rank of names against any of several forms of one search. */
export const bestRank = (names: readonly (string | null | undefined)[], searches: readonly string[]) =>
  searches.reduce<MatchRank>((best, search) => Math.min(best, matchRank(names, search)) as MatchRank, NO_MATCH)

/** A competition's names in every wording, its circuit's and their short names, and the other game it is of. */
const competitionSearchNames = (entry: CompetitionView) => [
  ...competitionNames(entry),
  entry.content.plan.circuit,
  entry.content.circuit?.name,
  entry.content.circuit?.shortName,
  ...gameNames(entry),
]

/** How well a competition's names, its circuit's and their short names answer a search, short names spelled out. */
export const competitionRank = (entry: CompetitionView, search: string) =>
  bestRank(competitionSearchNames(entry), competitionSearches(search))

/**
 * Published competitions whose name or circuit holds the search: the closest names first, then those not yet over,
 * then the newest season, then the latest to start.
 */
export function matchingCompetitions(catalog: CompetitionView[], search: string, now = Date.now()) {
  const over = (entry: CompetitionView) => Number(isOver(competitionStatus(entry.content, now)))
  return catalog
    .map((entry) => ({ entry, rank: competitionRank(entry, search) }))
    .filter(({ rank }) => rank < NO_MATCH)
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        over(a.entry) - over(b.entry) ||
        (b.entry.content.tournament.year || 0) - (a.entry.content.tournament.year || 0) ||
        byRecency(a.entry, b.entry),
    )
    .map(({ entry }) => entry)
}

/**
 * The competitions worth offering before anything is typed: those under way, then the next to start (as the directory
 * leads with them), then the last to finish, `size` at most.
 */
export function leadingCompetitions(catalog: CompetitionView[], size: number, now = Date.now()) {
  const ahead = aheadCompetitions(catalog, now)
  if (ahead.length >= size) return ahead.slice(0, size)
  const finished = catalog
    .filter((entry) => !ahead.includes(entry) && competitionStatus(entry.content, now) === "FINISHED")
    .sort((a, b) => (b.content.tournament.endsOn || "").localeCompare(a.content.tournament.endsOn || ""))
  return [...ahead, ...finished].slice(0, size)
}

/**
 * A text cut where the search matches it, ignoring case, tone marks and punctuation, so the matching part can be drawn
 * apart: the whole search where the text holds it, or else each of its words, the start of a word first.
 */
export function markMatch(text: string, search: string): { text: string; hit: boolean }[] {
  const key = searchKey(search)
  if (!key) return [{ text, hit: false }]
  // Folds one character at a time, so a position in the folded text maps back to the written one.
  const characters = [...text]
  const folded: string[] = []
  const origin: number[] = []
  characters.forEach((character, index) => {
    for (const part of foldSearchText(character).replace(/[-_.·:/()|\s]/g, " ")) {
      folded.push(part)
      origin.push(index)
    }
  })
  const line = folded.join("")
  const hits = new Array<boolean>(characters.length).fill(false)
  // The first free place the needle stands at, the start of a word before the inside of one. As in matchRank, a
  // search of one or two letters counts only at the start of the name.
  const mark = (needle: string) => {
    const places: number[] = []
    for (let at = line.indexOf(needle); at >= 0; at = line.indexOf(needle, at + 1)) {
      if (!hits[origin[at]!]) places.push(at)
    }
    const at =
      needle.length < 3
        ? places.find((place) => place === 0)
        : (places.find((place) => place === 0 || line[place - 1] === " ") ?? places[0])
    if (at === undefined) return false
    const end = origin[at + [...needle].length - 1]!
    for (let index = origin[at]!; index <= end; index += 1) hits[index] = true
    return true
  }
  if (!mark(key) && key.length >= 3) {
    key
      .split(" ")
      .filter((word) => word.length >= 2)
      .sort((a, b) => b.length - a.length)
      .forEach(mark)
  }
  const parts: { text: string; hit: boolean }[] = []
  characters.forEach((character, index) => {
    const last = parts[parts.length - 1]
    if (last && last.hit === hits[index]) last.text += character
    else parts.push({ text: character, hit: hits[index]! })
  })
  return parts
}

/**
 * Each suggestion once, by its kind and id, the first kept; the rest marked `twin` where another of them bears the
 * same name, so two teams both called Talon can be told apart.
 */
export function distinctSuggestions<T extends { kind: string; id: string; name: string; twin?: boolean }>(
  items: T[],
): T[] {
  const seen = new Set<string>()
  const unique = items.filter((item) => {
    const key = `${item.kind}:${item.id}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  const names = new Map<string, number>()
  for (const item of unique) names.set(searchKey(item.name), (names.get(searchKey(item.name)) ?? 0) + 1)
  return unique.map((item) => ((names.get(searchKey(item.name)) ?? 0) > 1 ? { ...item, twin: true } : item))
}

/** The searches a reader made, newest first: `search` joins them once, `size` at most. */
export function withSearch(searches: readonly string[], search: string, size = 6) {
  const term = search.trim().replace(/\s+/g, " ")
  if (!term) return [...searches]
  const key = foldSearchText(term)
  return [term, ...searches.filter((known) => foldSearchText(known) !== key)].slice(0, size)
}

/**
 * The groups of suggestions in the order they are shown: `lead` first where the search names its kind (the matches of
 * "sgp vs fl", the competitions of "awc"), then the group with the closest name, so the team a reader typed in full is
 * not under three competitions that only contain it; equal groups keep the order given.
 */
export function rankGroups<T extends { key: string; ranks: MatchRank[] }>(groups: T[], lead?: string): T[] {
  const best = (group: T) => (group.key === lead ? -1 : Math.min(NO_MATCH, ...group.ranks))
  return groups
    .map((group, order) => ({ group, order }))
    .filter(({ group }) => group.ranks.length > 0)
    .sort((a, b) => best(a.group) - best(b.group) || a.order - b.order)
    .map(({ group }) => group)
}
