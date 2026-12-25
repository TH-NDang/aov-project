import { foldSearchText } from "@aov/ui/lib/search-text"

/**
 * The matching of the Wiki's one search, without React: how well a name answers what was typed, the parts of a name to
 * light, and a short piece of a long text around the words found. Text is compared folded (no accents, the crossed d
 * as d, lower case), so a search typed without accents finds an accented name. A letter typed with its marks must
 * carry the same marks in the name (a "u" typed with an acute accent finds neither a plain "u" nor one with a hook);
 * only when nothing answers that way do the marks stop counting, so a slip of an accent still finds something.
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

/** A text folded three ways: whole, cut into words, and with the separators left out. */
interface FoldedForms {
  folded: string
  words: string[]
  joined: string
}

/**
 * The search as typed, folded. `marked` holds the same three forms in lower case with the accents kept, letter for
 * letter; it is there only while the search carries an accent, so that letter must carry it in a name too.
 */
export interface SearchQuery extends FoldedForms {
  marked?: FoldedForms
  /**
   * The words typed (by their place in `words`) that are never taken for a slip of another word: a word players use
   * as it is, a whole word of some name, or a word typed with its accents. Such a word must start a word of a name.
   */
  asTyped?: readonly boolean[]
  /**
   * The search typed with accents that no longer count: its words were typed apart, so a name is no longer found by
   * running its words together ("tet" is not the start of a name whose first word is "te").
   */
  loosened?: boolean
}

/**
 * A name folded once, for comparing against every search, with the same forms in lower case keeping their accents
 * (`marked`), letter for letter; left out for a name where some letter does not fold to exactly one letter.
 */
export interface SearchName extends FoldedForms {
  marked?: FoldedForms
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
  /** The text in lower case with its accents kept, letter for letter with `text`; absent where they do not line up. */
  markedText?: string
}

function forms(text: string): FoldedForms {
  return { folded: text, words: text.split(SEPARATORS).filter(Boolean), joined: text.replace(SEPARATORS, "") }
}

/** The text in lower case with its accents kept, when it lines up letter for letter with its folded form. */
function marked(text: string, folded: string) {
  const kept = text.normalize("NFC").toLowerCase()
  return kept.length === folded.length ? kept : undefined
}

function prepareName(text: string): SearchName {
  const spaced = text.replace(/\s+/gu, " ").trim()
  const folded = foldSearchText(spaced)
  const kept = marked(spaced, folded)
  return { ...forms(folded), marked: kept === undefined ? undefined : forms(kept) }
}

/** The search as typed, folded; undefined while it holds no letter or digit. */
export function searchQuery(text: string): SearchQuery | undefined {
  const name = prepareName(text)
  if (!name.joined) return undefined
  // Marks count only where the search carries one.
  return name.marked && name.marked.folded !== name.folded ? name : { ...name, marked: undefined }
}

/** The same search with its accents no longer counting. */
export function withoutMarks(query: SearchQuery): SearchQuery {
  return query.marked ? { ...query, marked: undefined, loosened: true } : query
}

export function prepareSearchable(entry: Searchable): PreparedSearchable {
  const names = (list: readonly string[] = []) => list.filter((name) => name.trim()).map(prepareName)
  const spaced = entry.text ? entry.text.replace(/\s+/gu, " ") : ""
  const text = spaced ? foldSearchText(spaced) : ""
  return { names: names(entry.names), related: names(entry.related), text, markedText: marked(spaced, text) }
}

/**
 * Whether `typed` shows in `text` at `at`. Both are folded; where the typed letter carries marks (`typedMarks`
 * differs from `typed` there) the text must carry the same ones (`textMarks`). Without the marks of either side only
 * the folded letters are compared.
 */
function fitsAt(
  text: string,
  textMarks: string | undefined,
  typed: string,
  typedMarks: string | undefined,
  at: number,
) {
  if (!text.startsWith(typed, at)) return false
  if (!typedMarks || !textMarks) return true
  for (let index = 0; index < typed.length; index++)
    if (typedMarks[index] !== typed[index] && textMarks[at + index] !== typedMarks[index]) return false
  return true
}

/** Every place `typed` shows in `text` with its marks, first to last. */
function* placesOf(text: string, textMarks: string | undefined, typed: string, typedMarks: string | undefined) {
  for (let at = text.indexOf(typed); at >= 0; at = text.indexOf(typed, at + 1))
    if (fitsAt(text, textMarks, typed, typedMarks, at)) yield at
}

const holds = (text: string, textMarks: string | undefined, typed: string, typedMarks: string | undefined) =>
  !placesOf(text, textMarks, typed, typedMarks).next().done

/**
 * Whether two words differ by at most one letter: one changed, missing, extra, or two neighbours swapped. Only the
 * start of `word` as long as `typed` (give or take one) is compared, so a word still being typed counts. Short words
 * lie close to many others, so the shorter the word the less is forgiven: below six letters the first letter must be
 * right, a word of four letters may only have one letter changed or two swapped, and the start of a name compared is
 * never shorter than four letters ("beta" is not "bea" with a letter added).
 */
export function nearWord(typed: string, word: string) {
  if (typed.length < 6 && typed[0] !== word[0]) return false
  const lengths = typed.length <= 4 ? [typed.length] : [typed.length, typed.length + 1, typed.length - 1]
  for (const length of lengths) {
    if (length < 4 || length > word.length) continue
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
  const marks = query.marked
  const own = marks && name.marked
  // A search typed with spaces and accents is not compared with the words of a name run together.
  const joined = !query.loosened
  const is = (text: string, textMarks: string | undefined, typed: string, typedMarks: string | undefined) =>
    text.length === typed.length && fitsAt(text, textMarks, typed, typedMarks, 0)
  if (
    is(name.folded, own?.folded, query.folded, marks?.folded) ||
    (joined && is(name.joined, own?.joined, query.joined, marks?.joined))
  )
    return MATCH_RANK.exact
  if (
    fitsAt(name.folded, own?.folded, query.folded, marks?.folded, 0) ||
    (joined && fitsAt(name.joined, own?.joined, query.joined, marks?.joined, 0))
  )
    return MATCH_RANK.start
  if (
    query.words.every((typed, at) =>
      name.words.some((word, index) => fitsAt(word, own?.words[index], typed, marks?.words[at], 0)),
    )
  )
    return MATCH_RANK.words
  if (
    holds(name.folded, own?.folded, query.folded, marks?.folded) ||
    (joined && holds(name.joined, own?.joined, query.joined, marks?.joined))
  )
    return MATCH_RANK.inside
  // A slip of one letter is forgiven only in a search whose accents no longer count.
  if (!typos || marks) return undefined
  // A slip of one letter is only forgiven in a word long enough to tell it from another, and never in a word that
  // stands as typed.
  if (
    query.joined.length >= 4 &&
    query.words.every((typed, at) =>
      typed.length < 4 || query.asTyped?.[at]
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
  if (entry.text && query.joined.length >= 3 && startsWordIn(entry, query)) return MATCH_RANK.text
  return undefined
}

/**
 * Each character of the folded text with the place in the original text it came from, and the same letters in lower
 * case keeping their accents (`marks`), one for each folded letter.
 */
function foldWithPlaces(text: string) {
  let folded = ""
  const marks: string[] = []
  const starts: number[] = []
  const ends: number[] = []
  let offset = 0
  for (const letter of text) {
    const plain = foldSearchText(letter)
    folded += plain
    for (let index = 0; index < plain.length; index++) {
      starts.push(offset)
      ends.push(offset + letter.length)
      marks.push(plain.length === 1 ? letter.toLowerCase() : plain[index]!)
    }
    // A mark written apart from its letter (a decomposed accent) belongs to the letter before it, so a lit part never
    // ends between the two, and the letter keeps the mark.
    if (!plain.length && ends.length) {
      ends[ends.length - 1] = offset + letter.length
      marks[marks.length - 1] = (marks[marks.length - 1]! + letter).normalize("NFC")
    }
    offset += letter.length
  }
  const kept = marks.map((mark) => (mark.length === 1 ? mark : "\u0000")).join("")
  return { folded, marks: kept, starts, ends }
}

const isWordStart = (folded: string, at: number) => at === 0 || /[\s'’\-.:·,()/]/u.test(folded[at - 1]!)

/** Whether the search shows in the entry's longer text, as typed (marks too) and at the start of a word. */
function startsWordIn(entry: PreparedSearchable, query: SearchQuery) {
  for (const at of placesOf(entry.text, entry.markedText, query.folded, query.marked?.folded))
    if (isWordStart(entry.text, at)) return true
  return false
}

/**
 * Where `needle` first shows in `folded`: with its marks at the start of a word, else with its marks anywhere, else
 * at the start of a word, else anywhere.
 */
function firstPlace(folded: string, marks: string, needle: string, needleMarks: string | undefined) {
  let best = -1
  let bestScore = -1
  for (let at = folded.indexOf(needle); at >= 0; at = folded.indexOf(needle, at + 1)) {
    const score =
      (needleMarks && fitsAt(folded, marks, needle, needleMarks, at) ? 2 : 0) + (isWordStart(folded, at) ? 1 : 0)
    if (score > bestScore) [best, bestScore] = [at, score]
    if (score === 3 || (!needleMarks && score === 1)) break
  }
  return best
}

/**
 * The places of a name the search matched, as [start, end) of the name itself, so it can be lit there with its accents
 * kept: the whole search where it shows as typed, else each word typed, else the search with the spaces left out.
 */
export function matchRanges(text: string, search: string): [number, number][] {
  const query = searchQuery(search)
  if (!query) return []
  const { folded, marks, starts, ends } = foldWithPlaces(text)
  const range = (at: number, length: number): [number, number] => [starts[at]!, ends[at + length - 1]!]

  const whole = firstPlace(folded, marks, query.folded, query.marked?.folded)
  if (whole >= 0) return [range(whole, query.folded.length)]

  const found = query.words.flatMap((word, index) => {
    const at = firstPlace(folded, marks, word, query.marked?.words[index])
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

export interface RankOptions {
  /** The worst rank each kind is offered at, so a loose match never fills the list with it; a kind left out is
   * offered at any rank. */
  worstRank?: Partial<Record<string, number>>
  /** Folded words never taken for a slip of another word ("skin" is not "skill" misspelt). */
  knownWords?: ReadonlySet<string>
}

/**
 * Which words of the search stand as typed: a known word, or a word typed with accents, which says the reader wrote
 * the word they meant.
 */
export function wordsAsTyped(query: SearchQuery, knownWords?: ReadonlySet<string>): SearchQuery {
  const marks = query.marked?.words
  const asTyped = query.words.map((word, at) => !!knownWords?.has(word) || (!!marks && marks[at] !== word))
  return asTyped.some(Boolean) ? { ...query, asTyped } : query
}

/**
 * Every entry the search finds, best first. A search typed with accents first finds only what carries them; when
 * nothing does, the accents stop counting. Slips of one letter are forgiven only when no name answers what was typed
 * as it is: otherwise every short word one letter away ("song" for "rong") would bury the names that do. A search
 * with accents that found something without them is not stretched further, and a word typed with accents or known
 * as it is (`knownWords`) is never taken for a slip of another.
 */
export function rankEntries<T extends RankableEntry>(
  entries: readonly T[],
  query: SearchQuery,
  locale: string,
  { worstRank = {}, knownWords }: RankOptions = {},
): RankedEntry<T>[] {
  const find = (search: SearchQuery, typos: boolean) => {
    const found: RankedEntry<T>[] = []
    for (const entry of entries) {
      const rank = searchRank(entry.search, search, typos)
      const worst = worstRank[entry.kind]
      if (rank !== undefined && (worst === undefined || rank <= worst)) found.push({ entry, rank })
    }
    return found
  }
  const plain = withoutMarks(wordsAsTyped(query, knownWords))
  let ranked = find(query, false)
  if (!ranked.length && query.marked) ranked = find(plain, false)
  if (!ranked.some((result) => result.rank < MATCH_RANK.text) && !(query.marked && ranked.length))
    ranked = find(plain, true)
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
