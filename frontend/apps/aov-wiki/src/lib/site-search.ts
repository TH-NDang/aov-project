import { foldSearchText } from "@aov/ui/lib/search-text"

/**
 * The matching of the Wiki's one search, without React: how well a name answers what was typed, the parts of a name to
 * light, and a short piece of a long text around the words found. Text is compared folded (no accents, the crossed d
 * as d, lower case), so a search typed without accents finds an accented name.
 */

/**
 * What separates the words of a name; a search typed without them still finds the name ("lubo" finds the accented
 * two-word name it spells).
 */
const SEPARATORS = /[\s'’\-.:·,()/]+/gu

/** How well an entry answers a search; a lower rank comes first. */
export const MATCH_RANK = {
  /** A name is what was typed. */
  exact: 0,
  /** A name starts with it. */
  start: 1,
  /** Every word typed starts a word of a name, in any order. */
  words: 2,
  /** A name holds it somewhere. */
  inside: 3,
  /** A name holds every word typed but for one wrong, missing or extra letter. */
  near: 4,
  /** A related name (a skin's hero) answers it: its own rank plus this. */
  related: 2,
  /** Only the longer text (a description, the stats) holds what was typed, as one phrase starting a word. */
  text: 7,
} as const

/** The best rank that still counts as the answer the reader meant, worth a card of its own. */
export const CONFIDENT_RANK = MATCH_RANK.start

export interface SearchQuery {
  folded: string
  words: string[]
  joined: string
}

/** A name folded once, for comparing against every search. */
export interface SearchName {
  folded: string
  words: string[]
  joined: string
}

/** What a search reads of an entry. */
export interface Searchable {
  /** The names a reader may type, the shown one first. */
  names: readonly string[]
  /** Names of what it belongs to, such as a skin's hero: a match there ranks below one on its own names. */
  related?: readonly string[]
  /** Longer text, such as a description or the names of its stats: a match there ranks last. */
  text?: string | null
}

export interface PreparedSearchable {
  names: SearchName[]
  related: SearchName[]
  text: string
}

function prepareName(text: string): SearchName {
  const folded = foldSearchText(text).replace(/\s+/gu, " ").trim()
  return { folded, words: folded.split(SEPARATORS).filter(Boolean), joined: folded.replace(SEPARATORS, "") }
}

/** The search as typed, folded; undefined while it holds no letter or digit. */
export function searchQuery(text: string): SearchQuery | undefined {
  const name = prepareName(text)
  return name.joined ? name : undefined
}

export function prepareSearchable(entry: Searchable): PreparedSearchable {
  const names = (list: readonly string[] = []) => list.filter((name) => name.trim()).map(prepareName)
  return {
    names: names(entry.names),
    related: names(entry.related),
    text: entry.text ? foldSearchText(entry.text).replace(/\s+/gu, " ") : "",
  }
}

/**
 * Whether two words differ by at most one letter: one changed, missing, extra, or two neighbours swapped. Only the
 * start of `word` as long as `typed` (give or take one) is compared, so a word still being typed counts.
 */
export function nearWord(typed: string, word: string) {
  for (const length of [typed.length, typed.length + 1, typed.length - 1]) {
    if (length < 1 || length > word.length) continue
    if (withinOneEdit(typed, word.slice(0, length))) return true
  }
  return false
}

function withinOneEdit(a: string, b: string) {
  if (a === b) return true
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  if (a.length === b.length) {
    // One letter changed, or two neighbours swapped.
    if (a.slice(i + 1) === b.slice(i + 1)) return true
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)
  }
  // One letter missing from the shorter.
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1)
}

/**
 * How well one name answers the search, or undefined when it does not. A slip of one letter is forgiven only with
 * `typos`: the search asks for that only once nothing answers as typed.
 */
export function nameRank(name: SearchName, query: SearchQuery, typos = true): number | undefined {
  if (!name.joined) return undefined
  if (name.folded === query.folded || name.joined === query.joined) return MATCH_RANK.exact
  if (name.folded.startsWith(query.folded) || name.joined.startsWith(query.joined)) return MATCH_RANK.start
  if (query.words.every((typed) => name.words.some((word) => word.startsWith(typed)))) return MATCH_RANK.words
  if (name.folded.includes(query.folded) || name.joined.includes(query.joined)) return MATCH_RANK.inside
  if (!typos) return undefined
  // A slip of one letter is only forgiven in a word long enough to tell it from another.
  if (
    query.joined.length >= 4 &&
    query.words.every((typed) =>
      typed.length < 4
        ? name.words.some((word) => word.startsWith(typed))
        : name.words.some((word) => nearWord(typed, word)),
    )
  )
    return MATCH_RANK.near
  return undefined
}

/** How well an entry answers the search, the lower the better, or undefined when it does not. */
export function searchRank(entry: PreparedSearchable, query: SearchQuery, typos = true): number | undefined {
  let best: number | undefined
  for (const name of entry.names) {
    const rank = nameRank(name, query, typos)
    if (rank !== undefined && (best === undefined || rank < best)) best = rank
    if (best === MATCH_RANK.exact) return best
  }
  for (const name of entry.related) {
    const rank = nameRank(name, query, typos)
    if (rank !== undefined && (best === undefined || rank + MATCH_RANK.related < best)) best = rank + MATCH_RANK.related
  }
  if (best !== undefined) return best
  // Three letters or more, as typed and starting a word: words scattered over a long text find what was not meant.
  if (entry.text && query.joined.length >= 3 && startsWordIn(entry.text, query.folded)) return MATCH_RANK.text
  return undefined
}

/** Each character of the folded text with the place in the original text it came from. */
function foldWithPlaces(text: string) {
  let folded = ""
  const starts: number[] = []
  const ends: number[] = []
  let offset = 0
  for (const letter of text) {
    const plain = foldSearchText(letter)
    folded += plain
    for (let index = 0; index < plain.length; index++) {
      starts.push(offset)
      ends.push(offset + letter.length)
    }
    // A mark written apart from its letter (a decomposed accent) belongs to the letter before it, so a lit part never
    // ends between the two.
    if (!plain.length && ends.length) ends[ends.length - 1] = offset + letter.length
    offset += letter.length
  }
  return { folded, starts, ends }
}

const isWordStart = (folded: string, at: number) => at === 0 || /[\s'’\-.:·,()/]/u.test(folded[at - 1]!)

/** Whether `needle` shows in `folded` at the start of a word. */
function startsWordIn(folded: string, needle: string) {
  for (let at = folded.indexOf(needle); at >= 0; at = folded.indexOf(needle, at + 1))
    if (isWordStart(folded, at)) return true
  return false
}

/** Where `needle` first shows in `folded`, at the start of a word when it shows there at all. */
function firstPlace(folded: string, needle: string) {
  let at = folded.indexOf(needle)
  const first = at
  while (at >= 0 && !isWordStart(folded, at)) at = folded.indexOf(needle, at + 1)
  return at >= 0 ? at : first
}

/**
 * The places of a name the search matched, as [start, end) of the name itself, so it can be lit there with its accents
 * kept: the whole search where it shows as typed, else each word typed, else the search with the spaces left out.
 */
export function matchRanges(text: string, search: string): [number, number][] {
  const query = searchQuery(search)
  if (!query) return []
  const { folded, starts, ends } = foldWithPlaces(text)
  const range = (at: number, length: number): [number, number] => [starts[at]!, ends[at + length - 1]!]

  const whole = firstPlace(folded, query.folded)
  if (whole >= 0) return [range(whole, query.folded.length)]

  const found = query.words.flatMap((word) => {
    const at = firstPlace(folded, word)
    return at >= 0 ? [range(at, word.length)] : []
  })
  if (found.length) return merged(found)

  // Typed without the spaces: compare the name without them, then map back.
  const kept: number[] = []
  for (let index = 0; index < folded.length; index++) if (!/[\s'’\-.:·,()/]/u.test(folded[index]!)) kept.push(index)
  const joined = kept.map((index) => folded[index]).join("")
  const at = joined.indexOf(query.joined)
  return at < 0 ? [] : [[starts[kept[at]!]!, ends[kept[at + query.joined.length - 1]!]!]]
}

function merged(ranges: [number, number][]) {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0])
  const result: [number, number][] = []
  for (const range of sorted) {
    const last = result.at(-1)
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1])
    else result.push([...range])
  }
  return result
}

/** A name cut into the parts a search lit and the parts it did not, in order. */
export function highlightParts(text: string, search: string) {
  const parts: { text: string; hit: boolean }[] = []
  let at = 0
  for (const [start, end] of matchRanges(text, search)) {
    if (start > at) parts.push({ text: text.slice(at, start), hit: false })
    parts.push({ text: text.slice(start, end), hit: true })
    at = end
  }
  if (at < text.length) parts.push({ text: text.slice(at), hit: false })
  return parts
}

/**
 * A short piece of a long text around the first word the search found there, cut at spaces and marked with an
 * ellipsis where it was cut; the start of the text when no word shows.
 */
export function snippet(text: string, search: string, length = 80) {
  const plain = text.replace(/\s+/gu, " ").trim()
  if (plain.length <= length) return plain
  const first = matchRanges(plain, search)[0]?.[0] ?? 0
  let start = Math.max(0, first - Math.floor(length / 3))
  if (start > 0) {
    const space = plain.indexOf(" ", start)
    start = space >= 0 && space < first ? space + 1 : start
  }
  let end = Math.min(plain.length, start + length)
  if (end < plain.length) {
    const space = plain.lastIndexOf(" ", end)
    end = space > first ? space : end
  }
  return `${start > 0 ? "…" : ""}${plain.slice(start, end)}${end < plain.length ? "…" : ""}`
}

/** What the search ranks: the entries of every kind, each prepared once. */
export interface RankableEntry {
  kind: string
  name: string
  search: PreparedSearchable
  /** Among entries that match as well, a lower order comes first. */
  order: number
  /** Out of the game now: listed after what is in it. */
  retired?: boolean
}

export interface RankedEntry<T> {
  entry: T
  rank: number
}

/** Kinds offered only for a close match, so a loose one never fills the list with them. */
export interface RankOptions {
  /** The worst rank each kind is offered at; a kind left out is offered at any rank. */
  worstRank?: Partial<Record<string, number>>
}

/**
 * Every entry the search finds, best first. Slips of one letter are forgiven only when no name answers what was typed
 * as it is: otherwise every short word one letter away ("song" for "rong") would bury the names that do.
 */
export function rankEntries<T extends RankableEntry>(
  entries: readonly T[],
  query: SearchQuery,
  locale: string,
  { worstRank = {} }: RankOptions = {},
): RankedEntry<T>[] {
  const find = (typos: boolean) => {
    const found: RankedEntry<T>[] = []
    for (const entry of entries) {
      const rank = searchRank(entry.search, query, typos)
      const worst = worstRank[entry.kind]
      if (rank !== undefined && (worst === undefined || rank <= worst)) found.push({ entry, rank })
    }
    return found
  }
  let ranked = find(false)
  if (!ranked.some((result) => result.rank < MATCH_RANK.text)) ranked = find(true)
  const collator = new Intl.Collator(locale, { sensitivity: "base", numeric: true })
  return ranked.sort(
    (a, b) =>
      a.rank - b.rank ||
      Number(!!a.entry.retired) - Number(!!b.entry.retired) ||
      a.entry.order - b.entry.order ||
      a.entry.name.length - b.entry.name.length ||
      collator.compare(a.entry.name, b.entry.name),
  )
}

export interface RankedGroup<T> {
  kind: string
  results: RankedEntry<T>[]
}

/**
 * The results gathered by kind. The kind of the page the reader is on comes first while one of its names answers the
 * search (not only its longer text), the quick filters last, the others by their best result, then in the order of
 * `kinds`.
 */
export function groupResults<T extends RankableEntry>(
  ranked: readonly RankedEntry<T>[],
  kinds: readonly string[],
  { first, last }: { first?: string; last?: string } = {},
): RankedGroup<T>[] {
  const groups = new Map<string, RankedEntry<T>[]>()
  for (const result of ranked) {
    const list = groups.get(result.entry.kind)
    if (list) list.push(result)
    else groups.set(result.entry.kind, [result])
  }
  const place = ({ kind, results }: RankedGroup<T>) =>
    kind === first && results[0]!.rank < MATCH_RANK.text ? -1 : kind === last ? 1 : 0
  const kindOrder = (kind: string) => (kinds.includes(kind) ? kinds.indexOf(kind) : kinds.length)
  return [...groups.entries()]
    .map(([kind, results]) => ({ kind, results }))
    .sort(
      (a, b) => place(a) - place(b) || a.results[0]!.rank - b.results[0]!.rank || kindOrder(a.kind) - kindOrder(b.kind),
    )
}
