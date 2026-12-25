import { searchKey } from "./search-key.ts"

/**
 * The words of the search field that are not names: the short names readers type for competition series, the words that
 * ask for a page of Stream (the schedule, the results, what is on, the videos) and the words that ask for the game
 * itself, which the Wiki answers. All are written folded, as `searchKey` gives them. This is the one list to edit; a
 * circuit page's own short name is read from the data and needs no line here.
 */

/**
 * Competition series by their short name and their full name. A search holding one also looks for the other, both
 * ways, so "dtdv 2025" finds the 2025 season of the series spelled out and "arena of valor world cup" finds "AWC 2024".
 */
export const COMPETITION_SHORT_NAMES: readonly (readonly [short: string, full: string])[] = [
  ["dtdv", "dau truong danh vong"],
  ["aic", "arena of valor international championship"],
  ["awc", "arena of valor world cup"],
  ["apl", "aov premier league"],
  ["rpl", "rov pro league"],
]

/** Whether `phrase` stands in `key` as whole words. */
const holds = (key: string, phrase: string) => ` ${key} `.includes(` ${phrase} `)
const swap = (key: string, from: string, to: string) => ` ${key} `.replace(` ${from} `, ` ${to} `).trim()

/** A search and its forms with a series' short name spelled out, or its full name cut short, once each. */
export function competitionSearches(search: string) {
  const key = searchKey(search)
  const forms = new Set([key])
  for (const [short, full] of COMPETITION_SHORT_NAMES) {
    if (holds(key, short)) forms.add(swap(key, short, full))
    if (holds(key, full)) forms.add(swap(key, full, short))
  }
  return [...forms]
}

/** Whether a search names a competition series by a name of the list, so its competitions answer it first. */
export const namesCompetitionSeries = (search: string) => competitionSearches(search).length > 1

/** The pages of Stream a word of the search may ask for. */
export type ShortcutKind = "SCHEDULE" | "RESULTS" | "LIVE" | "VIDEOS"

/** The words that ask for each page, longest first where one starts another. */
const SHORTCUT_WORDS: Record<ShortcutKind, readonly string[]> = {
  SCHEDULE: ["lich thi dau", "lich dau", "lich tran", "lich", "schedule", "fixtures", "chung ket", "ban ket", "final"],
  RESULTS: ["ket qua", "ti so", "ty so", "results", "result", "scores"],
  LIVE: ["truc tiep", "dang dien ra", "dang dau", "livestream", "live"],
  VIDEOS: ["highlights", "highlight", "video", "videos", "xem lai", "replay"],
}

/** Words that look for a round rather than for a name, so the schedule they open is not searched with them. */
const ROUND_WORDS = new Set(["chung ket", "ban ket", "final"])

/**
 * Words about the game rather than its tournaments: patches, items, builds, arcana, heroes and their skins. A search
 * holding one is offered on the Wiki.
 */
const WIKI_WORDS = [
  "cap nhat",
  "ban cap nhat",
  "update",
  "updates",
  "patch",
  "trang bi",
  "item",
  "items",
  "len do",
  "build",
  "ngoc",
  "bang ngoc",
  "phu hieu",
  "tuong",
  "hero",
  "heroes",
  "skin",
  "skins",
  "trang phuc",
  "beta",
  "may chu thu nghiem",
  "server thu nghiem",
  "test server",
  "phep bo tro",
  "combo",
  "nerf",
  "buff",
]

/** A page of Stream a search asks for, with the rest of its words to search that page with. */
export type SearchShortcut = { kind: ShortcutKind; to: string; rest: string }

/** The address of each page; the schedule and the results take the rest of the words as their own search. */
function shortcutPath(kind: ShortcutKind, rest: string) {
  const search = rest ? `&q=${encodeURIComponent(rest)}` : ""
  switch (kind) {
    case "SCHEDULE":
      return `/competitions?tab=schedule${search}`
    case "RESULTS":
      return `/competitions?tab=schedule&scope=results${search}`
    // Stream has no page of its own for what is on: the schedule's coming part opens on the matches under way.
    case "LIVE":
      return `/competitions?tab=schedule&scope=upcoming${search}`
    case "VIDEOS":
      return "/?tab=video"
  }
}

/**
 * The page of Stream a search asks for when it opens or ends with one of the words above, such as the schedule's
 * words, the results' words followed by a team or "highlight": the first kind whose words it holds, with the words
 * left over.
 */
export function searchShortcut(search: string): SearchShortcut | null {
  const key = searchKey(search)
  if (!key) return null
  for (const kind of Object.keys(SHORTCUT_WORDS) as ShortcutKind[]) {
    for (const phrase of SHORTCUT_WORDS[kind]) {
      const rest =
        key === phrase
          ? ""
          : key.startsWith(`${phrase} `)
            ? key.slice(phrase.length + 1)
            : key.endsWith(` ${phrase}`)
              ? key.slice(0, -phrase.length - 1)
              : null
      if (rest === null) continue
      const kept = ROUND_WORDS.has(phrase) ? "" : rest
      return { kind, to: shortcutPath(kind, kept), rest: kept }
    }
  }
  return null
}

/** Whether a search is about the game rather than its tournaments, so the Wiki is offered for it. */
export const asksTheWiki = (search: string) => {
  const key = searchKey(search)
  return !!key && WIKI_WORDS.some((phrase) => holds(key, phrase))
}

/**
 * The Wiki's own address (without its language) that opens its search on `search`: a list page that hands a `?q=` to
 * the search of the Wiki's header.
 */
export const wikiSearchPath = (search: string) => `/hero?q=${encodeURIComponent(search.trim())}`
