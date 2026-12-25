import {
  HERO_NICKNAMES,
  ITEM_NAME_WORDS,
  KNOWN_WORDS,
  LANE_WORDS,
  ROLE_WORDS,
  SEARCH_WORDS,
  SECTION_WORDS,
  SKIN_TIER_WORDS,
  SPELL_WORDS,
  STAT_WORDS,
  type SearchMeaning,
} from "@aov/ui/lib/search-vocabulary"
import {
  CONFIDENT_RANK,
  MATCH_RANK,
  groupResults,
  rankEntries,
  searchQuery,
  type RankableEntry,
  type RankedEntry,
  type RankedGroup,
  type SearchQuery,
} from "./site-search.ts"

/**
 * What a search asks for beyond the names it matches, read from the words players type (`SEARCH_WORDS`): a part of a
 * hero's pages with the hero's name ("build raz" opens Raz's build), something new ("new skin", the newest patch, the
 * test server) or a patch by its date. The names still answer as before; these words only put the answer they ask
 * for first. Everything here is plain data work, run on every key press, so it reads the words once and the entries
 * once per list.
 */

/** A part of a hero's pages a search can ask for with the hero's name. */
export type HeroPart = "build" | "arcana" | "enchantments" | "spell" | "skins" | "videos" | "guide" | "kit" | "changes"

const HERO_PARTS: readonly HeroPart[] = [
  "build",
  "arcana",
  "enchantments",
  "spell",
  "skins",
  "videos",
  "guide",
  "kit",
  "changes",
]

const isHeroPart = (meaning: SearchMeaning): meaning is HeroPart => (HERO_PARTS as readonly string[]).includes(meaning)

/** What a search for something new may be about. */
export type NewsSubject = "heroes" | "skins" | "items" | "changes"

const NEWS_SUBJECTS: readonly NewsSubject[] = ["heroes", "skins", "items", "changes"]

const isNewsSubject = (meaning: SearchMeaning): meaning is NewsSubject =>
  (NEWS_SUBJECTS as readonly string[]).includes(meaning)

/** A section a search can be about: a list of the Wiki, the patch notes, or the test server's page. */
export type SearchSection = "heroes" | "skins" | "items" | "updates" | "testServer"

/** The kind of result each meaning asks for, where it asks for one kind. */
const MEANING_KIND: Partial<Record<SearchMeaning, string>> = {
  heroes: "hero",
  skins: "skin",
  items: "item",
  arcana: "arcana",
  enchantments: "enchantment",
  spell: "spell",
  kit: "skill",
}

/** The kinds that are the answer itself to a search for something new, and so never listed before it. */
const NEWS_KINDS = new Set(["page", "update", "filter"])

export interface IntentEntry extends RankableEntry {
  key: string
  to: string
  /** The parts of a hero's pages, each with the name and the address a search for it opens. */
  parts?: Partial<Record<Exclude<HeroPart, "changes">, { name: string; to: string }>>
  /** What a search for something new finds here: a list of the newest heroes, an item the newest patch changed. */
  news?: readonly NewsSubject[]
  /** The section it is, for a search that names the section. */
  section?: SearchSection
}

interface Phrase {
  words: readonly string[]
  marks?: readonly string[]
  means: readonly SearchMeaning[]
}

let phrases: Phrase[] | undefined

/** Every phrase of `SEARCH_WORDS`, folded once, the longest first so that it wins over the words it holds. */
function allPhrases() {
  phrases ??= SEARCH_WORDS.flatMap(({ means, words }) =>
    words.flatMap((text) => {
      const query = searchQuery(text)
      return query ? [{ words: query.words, marks: query.marked?.words, means }] : []
    }),
  ).sort((a, b) => b.words.length - a.words.length)
  return phrases
}

/** Whether a word typed is the word of a phrase: the same letters, and the same marks wherever it was typed with any. */
function sameWord(typed: string, typedMarks: string | undefined, word: string, wordMarks: string | undefined) {
  if (typed !== word) return false
  if (!typedMarks || typedMarks === typed) return true
  if (!wordMarks) return false
  for (let index = 0; index < typed.length; index++)
    if (typedMarks[index] !== typed[index] && wordMarks[index] !== typedMarks[index]) return false
  return true
}

export interface SearchIntent {
  /** What the words of the search ask for, in the order they were typed. */
  means: SearchMeaning[]
  /** The words that asked for nothing, as a search of their own: a hero's name, a date. */
  rest?: SearchQuery
}

/** What a search asks for: the phrases of `SEARCH_WORDS` it holds as whole words, and the words left. */
export function readIntent(query: SearchQuery): SearchIntent {
  const means: SearchMeaning[] = []
  const rest: string[] = []
  const typed = query.words
  const marks = query.marked?.words
  for (let at = 0; at < typed.length;) {
    const phrase = allPhrases().find(
      ({ words, marks: phraseMarks }) =>
        words.length <= typed.length - at &&
        words.every((word, index) => sameWord(typed[at + index]!, marks?.[at + index], word, phraseMarks?.[index])),
    )
    if (!phrase) {
      rest.push(marks?.[at] ?? typed[at]!)
      at++
      continue
    }
    for (const meaning of phrase.means) if (!means.includes(meaning)) means.push(meaning)
    at += phrase.words.length
  }
  return { means, rest: rest.length ? searchQuery(rest.join(" ")) : undefined }
}

let vocabulary: Set<string> | undefined

/** Every word of the shared vocabulary, folded. */
function vocabularyWords() {
  if (vocabulary) return vocabulary
  const lists: (readonly string[])[] = [
    ...Object.values(SECTION_WORDS),
    ...SEARCH_WORDS.map((row) => row.words),
    KNOWN_WORDS,
    ...Object.values(HERO_NICKNAMES),
    ...Object.values(LANE_WORDS),
    ...Object.values(ROLE_WORDS),
    ...Object.values(SPELL_WORDS),
    ...ITEM_NAME_WORDS.map((row) => [row.word, ...row.also]),
    ...Object.values(STAT_WORDS),
    ...Object.values(SKIN_TIER_WORDS),
  ]
  vocabulary = new Set(lists.flat().flatMap((text) => searchQuery(text)?.words ?? []))
  return vocabulary
}

const knownByList = new WeakMap<readonly IntentEntry[], ReadonlySet<string>>()

/**
 * The words a search never takes for a slip of another: the words of the vocabulary and every whole word of a name
 * the search can find. Short words are left out: a slip is never forgiven in them anyway.
 */
export function knownWordsOf(entries: readonly IntentEntry[]): ReadonlySet<string> {
  const cached = knownByList.get(entries)
  if (cached) return cached
  const known = new Set(vocabularyWords())
  for (const entry of entries)
    for (const name of [...entry.search.names, ...entry.search.related])
      for (const word of name.words) if (word.length >= 4) known.add(word)
  knownByList.set(entries, known)
  return known
}

export interface FindingsOptions {
  /** The worst rank each kind is offered at; a kind left out is offered at any rank. */
  worstRank?: Partial<Record<string, number>>
  /** The kind of the page the reader is on, listed first while it answers. */
  pageKind?: string
  /** Every kind, in the order the panel lists kinds that answer as well. */
  kinds: readonly string[]
}

export interface Findings<T> {
  ranked: RankedEntry<T>[]
  groups: RankedGroup<T>[]
  /** The answer, when one is close enough to be worth a card of its own. */
  top?: T
}

/**
 * The results gathered by kind, as the names answered: a quick filter that answers better than anything else, as a
 * role or a lane typed in full does, comes first and takes the place of the best answer's card.
 */
function byNames<T extends IntentEntry>(ranked: RankedEntry<T>[], { kinds, pageKind }: FindingsOptions): Findings<T> {
  const best = ranked.find((result) => result.entry.kind !== "filter")
  const filter = ranked.find((result) => result.entry.kind === "filter")
  const filtersFirst = !!filter && (!best || filter.rank < best.rank)
  return {
    ranked,
    groups: groupResults(ranked, kinds, filtersFirst ? { first: "filter" } : { first: pageKind, last: "filter" }),
    top: !filtersFirst && best && best.rank <= CONFIDENT_RANK ? best.entry : undefined,
  }
}

/**
 * The results in the order a search's words asked for, each kind gathered where its first result stands; quick
 * filters last unless one leads.
 */
function inOrder<T extends IntentEntry>(lead: readonly RankedEntry<T>[], others: readonly RankedEntry<T>[]) {
  const seen = new Set<string>()
  const ranked: RankedEntry<T>[] = []
  for (const result of [...lead, ...others])
    if (!seen.has(result.entry.key)) {
      seen.add(result.entry.key)
      ranked.push(result)
    }
  const groups = new Map<string, RankedEntry<T>[]>()
  for (const result of ranked) {
    const list = groups.get(result.entry.kind)
    if (list) list.push(result)
    else groups.set(result.entry.kind, [result])
  }
  const first = ranked[0]
  const filtersLead = first?.entry.kind === "filter"
  const ordered = [...groups.entries()].map(([kind, results]) => ({ kind, results }))
  return {
    ranked,
    groups: filtersLead
      ? ordered
      : [...ordered.filter(({ kind }) => kind !== "filter"), ...ordered.filter(({ kind }) => kind === "filter")],
    top: first && !filtersLead && first.rank <= CONFIDENT_RANK ? first.entry : undefined,
  }
}

/** The entry that opens a part of a hero's pages: the hero renamed and sent there, or the hero itself. */
function heroPart<T extends IntentEntry>(hero: T, part: HeroPart): T {
  const target = part === "changes" ? undefined : hero.parts?.[part]
  return target ? { ...hero, key: `${hero.key}#${part}`, name: target.name, to: target.to } : hero
}

const answer = <T>(entry: T): RankedEntry<T> => ({ entry, rank: MATCH_RANK.exact })
/** A result listed first that is not the one answer: it gets no card of its own. */
const listed = <T>(entry: T): RankedEntry<T> => ({ entry, rank: MATCH_RANK.words })

/**
 * Every result of a search, in the order its words ask for, gathered by kind, with the best one when it is close
 * enough. A hero's name with a part of its pages ("skin raz", "arcana raz") puts the address of that part first,
 * then the hero's results of that kind. Words asking for something new, for the patch notes or for the test server put
 * the test server, the newest patch (or the patch of a date typed with them) and what that patch changed first, then
 * the sections they name. A search that names a kind ("skin sss") with words that find nothing together lists what the
 * other words find, that kind first. Any other search lists what its names answer.
 */
export function searchFindings<T extends IntentEntry>(
  entries: readonly T[],
  text: string,
  locale: string,
  options: FindingsOptions,
): Findings<T> {
  const query = searchQuery(text)
  if (!query) return { ranked: [], groups: [] }
  const knownWords = knownWordsOf(entries)
  const rank = (list: readonly T[], search: SearchQuery) =>
    rankEntries(list, search, locale, { worstRank: options.worstRank, knownWords })
  const plain = rank(entries, query)
  const { means, rest } = readIntent(query)
  if (!means.length) return byNames(plain, options)
  const has = (meaning: SearchMeaning) => means.includes(meaning)
  const found = rest ? rank(entries, rest) : []

  // A part of a hero's pages, or what changed for the hero, with the hero's name.
  const parts = means.filter(isHeroPart)
  if (!parts.length && (has("new") || has("update"))) parts.push("changes")
  const heroes = found.filter((result) => result.entry.kind === "hero")
  const named = heroes[0]
  if (parts.length && named && named.rank <= MATCH_RANK.near) {
    const lead = heroes
      .filter((result) => result.rank === named.rank)
      .slice(0, 3)
      .flatMap((result) => parts.map((part) => answer(heroPart(result.entry, part))))
    const newest = parts.includes("changes") ? newestUpdate(entries) : undefined
    if (newest) lead.push(listed(newest))
    const kinds = parts.flatMap((part) => MEANING_KIND[part] ?? [])
    lead.push(...found.filter((result) => kinds.includes(result.entry.kind)))
    return inOrder(lead, [...found, ...plain])
  }

  // Something new, the patch notes, the test server.
  const test = has("testServer")
  const update = has("update")
  const fresh = has("new")
  if (test || update || fresh || has("changes")) {
    const subjects = means.filter(isNewsSubject)
    const lead: RankedEntry<T>[] = plain.filter(
      (result) => result.rank === MATCH_RANK.exact && !NEWS_KINDS.has(result.entry.kind),
    )
    const section = (kind: SearchSection) => entries.filter((entry) => entry.section === kind)
    if (test) lead.push(...section("testServer").map(answer))
    const updates = entries.filter((entry) => entry.kind === "update").sort((a, b) => a.order - b.order)
    if (update && rest) lead.push(...rank(updates, rest).map((result) => answer(result.entry)))
    const news = entries
      .filter((entry) =>
        subjects.length
          ? entry.news?.some((subject) => subjects.includes(subject))
          : fresh && entry.kind === "filter" && entry.news?.length,
      )
      .sort((a, b) => Number(a.kind !== "filter") - Number(b.kind !== "filter") || a.order - b.order)
    const shortcuts = news.filter((entry) => entry.kind === "filter").map(answer)
    const changed = news.filter((entry) => entry.kind !== "filter").map(listed)
    const newest = updates[0] && answer(updates[0])
    // What changed comes before the patch, unless the patch was asked for by name.
    if (subjects.length && !update) lead.push(...shortcuts, ...changed, ...(newest ? [newest] : []))
    else lead.push(...(newest ? [newest] : []), ...shortcuts, ...changed)
    if (fresh && !test) lead.push(...section("testServer").map(listed))
    const sections: SearchSection[] = [...subjects.filter((subject) => subject !== "changes")]
    if (update || fresh) sections.push("updates")
    lead.push(...sections.flatMap(section).map(listed))
    if (update && !rest) lead.push(...updates.map(listed))
    return inOrder(lead, [...found, ...plain])
  }

  // A kind named with words that find nothing together: what the other words find, that kind first.
  if (rest && !(plain[0] && plain[0].rank < MATCH_RANK.near)) {
    const kind = means.map((meaning) => MEANING_KIND[meaning]).find(Boolean)
    const seen = new Set(found.map((result) => result.entry.key))
    return byNames([...found, ...plain.filter((result) => !seen.has(result.entry.key))], {
      ...options,
      pageKind: kind ?? options.pageKind,
    })
  }
  return byNames(plain, options)
}

/** The newest published patch: the update listed first among those that answer as well. */
function newestUpdate<T extends IntentEntry>(entries: readonly T[]) {
  let newest: T | undefined
  for (const entry of entries) if (entry.kind === "update" && (!newest || entry.order < newest.order)) newest = entry
  return newest
}
