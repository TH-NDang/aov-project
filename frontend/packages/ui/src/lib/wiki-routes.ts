/**
 * The addresses of the Wiki in each of its languages (ADR-039): `/<prefix>/<section word>/<slug>`, such as
 * `/vi/tuong/ngo-khong` and `/en/hero/wukong` for one hero.
 *
 * The app itself keeps one language-free path per page, the "internal path" its routes match: `/hero/wukong`,
 * `/warehouse/spells/cap-cuu`. Codes are the ids in it. This module turns an internal path into the address a reader
 * sees and back, with the public slug index (`GET /api/wiki/v1/slugs`). Wiki, Stream and Admin share it, so the
 * section words live in one place.
 */

export type WikiLocale = "vi-VN" | "en-US" | "zh-TW" | "th-TH" | "id-ID"

/** The languages addresses are written in, the ones with slugs of their own. */
export type AddressLocale = "vi-VN" | "en-US"

export interface WikiLanguage {
  locale: WikiLocale
  /** What its addresses start with. */
  prefix: string
  /** Its name in itself, so readers find their own whichever language the page is in. */
  name: string
  /** The language of links between the versions of a page (hreflang). */
  hreflang: string
  /**
   * The language its section words and slugs are written in. Every language beyond Vietnamese and English reads the
   * English addresses under its own prefix (ADR-084): slugs have no letters outside ASCII (ADR-039), and names in the
   * Indonesian game are the English ones.
   */
  addresses: AddressLocale
}

/** Each language of the Wiki; the first is the default. */
export const WIKI_LOCALES: readonly WikiLanguage[] = [
  // vi-only: each language is named in its own language.
  { locale: "vi-VN", prefix: "vi", name: "Tiếng Việt", hreflang: "vi", addresses: "vi-VN" },
  { locale: "en-US", prefix: "en", name: "English", hreflang: "en", addresses: "en-US" },
  { locale: "zh-TW", prefix: "zh-tw", name: "繁體中文", hreflang: "zh-Hant", addresses: "en-US" },
  { locale: "th-TH", prefix: "th-th", name: "ไทย", hreflang: "th", addresses: "en-US" },
  { locale: "id-ID", prefix: "id-id", name: "Bahasa Indonesia", hreflang: "id", addresses: "en-US" },
]

export const DEFAULT_WIKI_LOCALE: WikiLocale = "vi-VN"

export const isWikiLocale = (value: unknown): value is WikiLocale => WIKI_LOCALES.some((row) => row.locale === value)

const languageOf = (locale: WikiLocale) => WIKI_LOCALES.find((row) => row.locale === locale)!

export const wikiPrefix = (locale: WikiLocale) => languageOf(locale).prefix

/** The language the addresses of a language are written in, which is also the one whose slugs they carry. */
export const addressLocale = (locale: WikiLocale) => languageOf(locale).addresses

/** The language tag of a link to a page in a locale, such as `zh-Hant` for Taiwan's. */
export const hreflangOf = (locale: string) =>
  WIKI_LOCALES.find((row) => row.locale === locale)?.hreflang ?? locale.split("-")[0]!

/** The Wiki language for a reader's language tag: the same one, one of the same language, else the default. */
export function wikiLocaleOf(value: string | null | undefined): WikiLocale {
  if (isWikiLocale(value)) return value
  const language = value?.split("-")[0]?.toLowerCase()
  return WIKI_LOCALES.find((row) => row.locale.split("-")[0] === language)?.locale ?? DEFAULT_WIKI_LOCALE
}

/** A segment of an address in each language that writes its own. */
const segment = (vietnamese: string, english: string): Record<AddressLocale, string> => ({
  "vi-VN": vietnamese,
  "en-US": english,
})

/** The first segment of an internal path, and how each language writes it. */
const SECTION_WORDS = {
  hero: segment("tuong", "hero"),
  skins: segment("trang-phuc", "skins"),
  "battle-pass": segment("so-su-menh", "battle-pass"),
  ranked: segment("meta-tuong", "hero-meta"),
  matchups: segment("tuong-quan-tuong", "hero-matchups"),
  warehouse: segment("kho", "armory"),
  terms: segment("thuat-ngu", "glossary"),
  modes: segment("che-do", "modes"),
  map: segment("ban-do", "map"),
  "stat-limits": segment("gioi-han-chi-so", "stat-limits"),
  settings: segment("cai-dat", "settings"),
  updates: segment("cap-nhat", "updates"),
  videos: segment("video", "videos"),
  "official-links": segment("link-chinh-thuc", "official-links"),
  contact: segment("lien-he", "contact"),
  account: segment("tai-khoan", "account"),
} as const

/** The armory's tabs, the segment after its section. */
const WAREHOUSE_WORDS = {
  items: segment("trang-bi", "items"),
  enchantments: segment("phu-hieu", "enchantments"),
  arcana: segment("ngoc", "arcana"),
  spells: segment("phu-tro", "spells"),
  builds: segment("build", "builds"),
} as const

/** Pages of a section with a fixed name, written in each language like the section; entries keep their own words. */
const PAGE_WORDS: Partial<Record<keyof typeof SECTION_WORDS, Record<string, Record<AddressLocale, string>>>> = {
  // The patches on the game's test server (ADR-052); a patch's own page is its date code.
  updates: { "test-server": segment("may-chu-thu-nghiem", "test-server") },
  // The topics of the settings page, which gathers the game's Settings menu by what the player wants to change.
  settings: {
    controls: segment("dieu-khien", "controls"),
    "picture-network": segment("hinh-anh-va-mang", "picture-and-network"),
    privacy: segment("rieng-tu", "privacy"),
    // The reader's own set of settings, to send in one link (ADR-075).
    set: segment("bo-cai-dat", "setup"),
  },
}

type Section = keyof typeof SECTION_WORDS
type WarehouseTab = keyof typeof WAREHOUSE_WORDS

/** The internal name of a section's fixed page written in any language, or nothing for an entry's segment. */
function pageOf(section: Section | undefined, word: string) {
  const pages = section && PAGE_WORDS[section]
  if (!pages) return undefined
  return Object.keys(pages).find((page) => WIKI_LOCALES.some((row) => pages[page]![row.addresses] === word))
}

/** The kinds of the slug index. */
export type WikiSlugKind = "hero" | "item" | "arcana" | "spell" | "enchantment" | "term" | "mode"

const WAREHOUSE_KINDS: Record<WarehouseTab, WikiSlugKind> = {
  items: "item",
  enchantments: "enchantment",
  arcana: "arcana",
  spells: "spell",
  // The Build page names the hero it builds for.
  builds: "hero",
}

/** Which kind the entry segment of each section names; patches keep their date code in every language. */
const SECTION_KINDS: Partial<Record<Section, WikiSlugKind>> = {
  hero: "hero",
  // The hero whose counters are being read.
  matchups: "hero",
  terms: "term",
  modes: "mode",
  map: "mode",
}

/** Where each kind's entries have their pages, as internal paths. */
const ENTRY_SECTIONS: Record<WikiSlugKind, string> = {
  hero: "/hero",
  item: "/warehouse/items",
  arcana: "/warehouse/arcana",
  spell: "/warehouse/spells",
  enchantment: "/warehouse/enchantments",
  term: "/terms",
  mode: "/modes",
}

/** The internal path of an entry's page, named by its code or id; a form of a hero opens on the hero that holds it. */
export const wikiEntryPath = (kind: WikiSlugKind, key: string) => `${ENTRY_SECTIONS[kind]}/${encodeURIComponent(key)}`

/** Paths that keep one address in every language: the identity provider returns readers to the login callback. */
const UNPREFIXED = /^\/auth(?:\/|$)/

/** One entry of the public slug index. */
export interface WikiSlugEntry {
  kind: string
  id?: string | null
  code: string
  /** The current slug per locale, only for locales that have one. */
  slugs: Partial<Record<string, string>>
  /** Earlier slugs per locale; they still lead to the entry. */
  retired?: Partial<Record<string, readonly string[]>>
  /** Other identifiers that still lead to the entry, such as a hero's legacy codes. */
  aliases?: readonly string[]
}

interface KindIndex {
  current: Map<string, Map<string, WikiSlugEntry>>
  retired: Map<string, Map<string, WikiSlugEntry>>
  identifiers: Map<string, WikiSlugEntry>
}

/** The slug index arranged for lookups, built once per answer. */
export interface WikiSlugLookup {
  /** The entry a path segment names in a locale: its slug there, an earlier slug, its code, id or legacy code. */
  find(kind: WikiSlugKind, segment: string, locale: WikiLocale): WikiSlugEntry | undefined
}

const entryMap = (outer: Map<string, Map<string, WikiSlugEntry>>, locale: string) => {
  let inner = outer.get(locale)
  if (!inner) outer.set(locale, (inner = new Map()))
  return inner
}

export function wikiSlugLookup(entries: readonly WikiSlugEntry[]): WikiSlugLookup {
  const kinds = new Map<string, KindIndex>()
  for (const entry of entries) {
    let index = kinds.get(entry.kind)
    if (!index) kinds.set(entry.kind, (index = { current: new Map(), retired: new Map(), identifiers: new Map() }))
    for (const [locale, slug] of Object.entries(entry.slugs)) if (slug) entryMap(index.current, locale).set(slug, entry)
    for (const [locale, slugs] of Object.entries(entry.retired ?? {}))
      for (const slug of slugs ?? []) entryMap(index.retired, locale).set(slug, entry)
    for (const identifier of [entry.code, entry.id, ...(entry.aliases ?? [])])
      if (identifier && !index.identifiers.has(identifier)) index.identifiers.set(identifier, entry)
  }
  return {
    find(kind, segment, locale) {
      const index = kinds.get(kind)
      if (!index) return undefined
      // Slugs are unique per kind and language, and never equal another entry's code. A slug of another language can
      // equal one of this language, so this language goes first.
      const own = addressLocale(locale)
      const others = WIKI_LOCALES.map((row) => row.locale).filter((other) => other !== own)
      return (
        index.current.get(own)?.get(segment) ??
        index.retired.get(own)?.get(segment) ??
        index.identifiers.get(segment) ??
        others.map((other) => index.current.get(other)?.get(segment)).find(Boolean) ??
        others.map((other) => index.retired.get(other)?.get(segment)).find(Boolean)
      )
    },
  }
}

const EMPTY_LOOKUP = wikiSlugLookup([])

const decode = (segment: string) => {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

/** Splits a path or address into its path and the query and hash after it. */
function splitPath(path: string) {
  const end = path.search(/[?#]/)
  return end < 0 ? { pathname: path, rest: "" } : { pathname: path.slice(0, end), rest: path.slice(end) }
}

function sectionOf(word: string, locale: WikiLocale): Section | undefined {
  const sections = Object.keys(SECTION_WORDS) as Section[]
  return (
    sections.find((section) => SECTION_WORDS[section][addressLocale(locale)] === word) ??
    sections.find((section) => WIKI_LOCALES.some((row) => SECTION_WORDS[section][row.addresses] === word)) ??
    sections.find((section) => section === word)
  )
}

function tabOf(word: string, locale: WikiLocale): WarehouseTab | undefined {
  const tabs = Object.keys(WAREHOUSE_WORDS) as WarehouseTab[]
  return (
    tabs.find((tab) => WAREHOUSE_WORDS[tab][addressLocale(locale)] === word) ??
    tabs.find((tab) => WIKI_LOCALES.some((row) => WAREHOUSE_WORDS[tab][row.addresses] === word)) ??
    tabs.find((tab) => tab === word)
  )
}

/** The kind an internal path's entry segment names, and where that segment is. */
function subjectSlot(section: Section | undefined, tab: string | undefined) {
  if (section === "warehouse") {
    const kind = tab && WAREHOUSE_KINDS[tab as WarehouseTab]
    return kind ? { kind, at: 2 } : undefined
  }
  const kind = section && SECTION_KINDS[section]
  return kind ? { kind, at: 1 } : undefined
}

/** The entry an internal path is about: `/hero/wukong/mid` is about the hero `wukong`. */
export function wikiPathSubject(internalPath: string): { kind: WikiSlugKind; code: string } | undefined {
  const segments = splitPath(internalPath).pathname.split("/").slice(1)
  const slot = subjectSlot(segments[0] as Section, segments[1])
  const code = slot && segments[slot.at]
  return slot && code ? { kind: slot.kind, code: decode(code) } : undefined
}

/** The same internal path naming its entry by `segment` instead, such as an earlier slug of the entry. */
export function withWikiPathSubject(internalPath: string, segment: string) {
  const { pathname, rest } = splitPath(internalPath)
  const segments = pathname.split("/").slice(1)
  const slot = subjectSlot(segments[0] as Section, segments[1])
  if (!slot || !segments[slot.at]) return internalPath
  segments[slot.at] = encodeURIComponent(segment)
  return `/${segments.join("/")}${rest}`
}

/** Whether an address of the Wiki starts with a language prefix. */
export function wikiAddressLocale(address: string): WikiLocale | undefined {
  const [, first] = splitPath(address).pathname.split("/")
  return WIKI_LOCALES.find((row) => row.prefix === first)?.locale
}

/**
 * The address of an internal path in a language: `/hero/wukong` in vi-VN is `/vi/tuong/ngo-khong`. The query and hash
 * stay. An entry without a slug in that language keeps the segment it was given, usually its code; so does any entry
 * while the index is not loaded. An address that already has a language prefix, and a path that keeps one address in
 * every language, are returned unchanged.
 */
export function localizeWikiPath(path: string, locale: WikiLocale, lookup: WikiSlugLookup = EMPTY_LOOKUP): string {
  if (!path.startsWith("/") || path.startsWith("//")) return path
  const { pathname, rest } = splitPath(path)
  if (UNPREFIXED.test(pathname) || wikiAddressLocale(pathname)) return path
  const segments = pathname.split("/").slice(1)
  const prefix = `/${wikiPrefix(locale)}`
  const own = addressLocale(locale)
  if (!segments[0]) return `${prefix}/${rest}`
  const section = segments[0] in SECTION_WORDS ? (segments[0] as Section) : undefined
  const out = [...segments]
  if (section) out[0] = SECTION_WORDS[section][own]
  if (section === "warehouse" && segments[1] && segments[1] in WAREHOUSE_WORDS)
    out[1] = WAREHOUSE_WORDS[segments[1] as WarehouseTab][own]
  const page = section && segments[1] ? PAGE_WORDS[section]?.[segments[1]] : undefined
  if (page) out[1] = page[own]
  const slot = subjectSlot(section, segments[1])
  const segment = slot && segments[slot.at]
  if (slot && segment) {
    const entry = lookup.find(slot.kind, decode(segment), locale)
    const slug = entry && (entry.slugs[own] ?? entry.code)
    if (slug) out[slot.at] = encodeURIComponent(slug)
  }
  return `${prefix}/${out.join("/")}${rest}`
}

export type WikiAddress =
  /** A page in one language; `canonical` is its own address with the current slug, the one to show. */
  | { kind: "page"; locale: WikiLocale; internalPath: string; canonical: string }
  /** An address from before the language prefixes; it moves to the same page in a language. */
  | { kind: "legacy"; internalPath: string }
  /** An address that keeps one form in every language, such as the login callback. */
  | { kind: "fixed"; internalPath: string }

/**
 * Reads an address of the Wiki: its language and the internal path the app's routes match. Section words of every
 * language and internal names are understood, and the entry segment may be a slug of any language, an earlier slug,
 * the code, the id or a legacy code; `canonical` says where such an address belongs. Only the path is read.
 */
export function readWikiAddress(pathname: string, lookup: WikiSlugLookup = EMPTY_LOOKUP): WikiAddress {
  if (UNPREFIXED.test(pathname)) return { kind: "fixed", internalPath: pathname }
  const locale = wikiAddressLocale(pathname)
  if (!locale) {
    // People type /wiki for the home page, since Stream and Admin live in folders; a page under it is the Wiki's own.
    // Extra slashes go, so the address stays on this site.
    const internalPath = `/${pathname.replace(/^\/wiki(?=\/|$)/i, "").replace(/^[/\\]+/, "")}`
    return { kind: "legacy", internalPath }
  }
  const segments = pathname.split("/").slice(2)
  // Readers still type /wiki after the language too: /vi/wiki is the home page, /en/wiki/hero/airi a hero.
  if (segments[0]?.toLowerCase() === "wiki") segments.shift()
  if (!segments[0]) return { kind: "page", locale, internalPath: "/", canonical: localizeWikiPath("/", locale) }
  const section = sectionOf(decode(segments[0]), locale)
  const internal = [...segments]
  if (section) internal[0] = section
  const tab = section === "warehouse" && segments[1] ? tabOf(decode(segments[1]), locale) : undefined
  if (tab) internal[1] = tab
  const page = segments[1] ? pageOf(section, decode(segments[1])) : undefined
  if (page) internal[1] = page
  const slot = subjectSlot(section, internal[1])
  const segment = slot && segments[slot.at]
  if (slot && segment) {
    const entry = lookup.find(slot.kind, decode(segment), locale)
    if (entry) internal[slot.at] = encodeURIComponent(entry.code)
  }
  const internalPath = `/${internal.join("/")}`.replace(/(?<=.)\/$/, "")
  return { kind: "page", locale, internalPath, canonical: localizeWikiPath(internalPath, locale, lookup) }
}

/**
 * The full address of a page on the Wiki, for the sites that link to it (Stream, Admin): `wikiUrl` is where the Wiki
 * lives, `locale` the reader's language. Without the slug index the entry keeps the key it was given, and the Wiki
 * moves the reader to its canonical address.
 */
export function wikiPageUrl(wikiUrl: string, internalPath: string, locale: string, lookup?: WikiSlugLookup) {
  const address = localizeWikiPath(internalPath, wikiLocaleOf(locale), lookup)
  return new URL(address.replace(/^\//, ""), wikiUrl.replace(/\/*$/, "/")).href
}

/**
 * The entry a Wiki address names, in any of its forms: with or without a language, by slug, earlier slug, code or id.
 * `path` is the address without the Wiki's own base.
 */
export function wikiAddressSubject(path: string, lookup?: WikiSlugLookup) {
  const read = readWikiAddress(path, lookup)
  const subject = wikiPathSubject(read.internalPath)
  if (!subject) return undefined
  const locale = read.kind === "page" ? read.locale : DEFAULT_WIKI_LOCALE
  return { ...subject, entry: lookup?.find(subject.kind, subject.code, locale) }
}
