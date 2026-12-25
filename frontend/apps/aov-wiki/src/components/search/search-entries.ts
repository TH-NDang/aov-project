import { referenceTranslation, type EntityReference, type RichTextSettings } from "@aov/ui/lib/entity-rich-text"
import { ITEM_STAT_FILTERS, itemStatDefinitionByCode } from "@aov/ui/lib/item-description"
import { localeText } from "@aov/ui/lib/locale-text"
import {
  HERO_NICKNAMES,
  ITEM_NAME_WORDS,
  LANE_WORDS,
  LIMITED_SKIN_CODE,
  ROLE_WORDS,
  SECTION_WORDS,
  SKIN_TIER_WORDS,
  SPELL_WORDS,
  STAT_WORDS,
} from "@aov/ui/lib/search-vocabulary"
import { foldSearchText } from "@aov/ui/lib/search-text"
import { SKIN_RANK_LETTERS, type SkinRankKey } from "@aov/ui/components/skin-tier-marks"
import type { GearKind } from "@aov/ui/components/gear-frame"
import type { FocalPoint } from "@aov/ui/lib/focal-point"
import type { WikiPatch } from "../../context/wiki-context"
import type { ModeCard } from "../../lib/mode-cards"
import type { HeroGlyphName } from "../hero-glyph"
import type { WikiIconName } from "../wiki-icon"
import type { HeroListItem } from "../../lib/hero-api"
import type { HeroNameIndex } from "../../lib/hero-names"
import { HERO_CHANGE, HERO_POSITIONS, HERO_ROLES } from "../../lib/hero-classifications"
import { libraryHeroes } from "../../lib/hero-forms"
import { buildPath } from "../../lib/build-address"
import { skinPath } from "../../lib/skin-address"
import { inWikiGlossary } from "../../lib/wiki-references"
import { plainText } from "../../lib/seo/page-meta"
import { prepareSearchable, type PreparedSearchable } from "../../lib/site-search"
import type { HeroPart, NewsSubject, SearchSection } from "../../lib/search-intent"
import { SECTION_NAMES, wikiSections } from "../../lib/wiki-sections"
import type { HeroSearchIndex } from "../../lib/hero-search-index"
import { SKIN_RANKS, skinRankOf, tierOptions } from "../../lib/skin-tiers"
import { warehousePath } from "../../lib/wiki-catalog"
import {
  warehouseImage,
  warehouseName,
  warehouseText,
  type PublishedWarehouseRecord,
  type WarehouseKind,
} from "../../lib/warehouse-types"

/** The kinds of things the search finds, each a tab of its own, in the order the panel lists them. */
export const SEARCH_KINDS = [
  "hero",
  "skin",
  "skill",
  "item",
  "enchantment",
  "arcana",
  "spell",
  "mode",
  "term",
  "update",
  "page",
] as const
export type SearchKind = (typeof SEARCH_KINDS)[number] | "filter"

export const SEARCH_KIND_NAMES: Record<SearchKind, readonly [string, string]> = {
  hero: ["Tướng", "Heroes"],
  skin: ["Trang phục", "Skins"],
  skill: ["Chiêu", "Abilities"],
  item: ["Trang bị", "Equipment"],
  enchantment: ["Phù hiệu", "Enchantments"],
  arcana: ["Bảng ngọc", "Arcana"],
  spell: ["Phụ trợ", "Talents"],
  mode: ["Chế độ", "Modes"],
  term: ["Thuật ngữ", "Terms"],
  update: ["Cập nhật", "Updates"],
  page: ["Mục", "Sections"],
  filter: ["Lọc nhanh", "Quick filters"],
}

/** The section page of each kind, whose own kind the search lists first while the reader is on it. */
export const SEARCH_KIND_PAGES: [SearchKind, RegExp][] = [
  ["hero", /^\/hero\/?$/],
  ["skin", /^\/skins\/?$/],
  ["item", /^\/warehouse\/items(\/|$)/],
  ["enchantment", /^\/warehouse\/enchantments(\/|$)/],
  ["arcana", /^\/warehouse\/arcana(\/|$)/],
  ["spell", /^\/warehouse\/spells(\/|$)/],
  ["mode", /^\/modes\/?$/],
  ["term", /^\/terms(\/|$)/],
  ["update", /^\/updates\/?$/],
]

export const searchKindOfPage = (pathname: string) => SEARCH_KIND_PAGES.find(([, page]) => page.test(pathname))?.[0]

/** What stands at the start of a result. */
export type SearchPicture =
  | { type: "image"; src?: string; shape: "round" | "square" }
  /** An item, enchantment, arcana or spell in its socket, as everywhere on the site; `branch` tones an enchantment. */
  | { type: "gear"; gear: GearKind; src?: string; branch?: string | null }
  | { type: "entity"; entity: EntityReference }
  | { type: "icon"; icon: WikiIconName }
  | { type: "glyph"; glyph: HeroGlyphName }
  /** A skin's portrait, kept framed on its focal point. */
  | { type: "portrait"; src?: string; focus?: FocalPoint | null }
  | { type: "rank"; rank: SkinRankKey }

/** What a result shows beside its name: a short line, the marks of a hero's lanes, a price or a patch's date. */
export type SearchNote =
  | { type: "text"; text: string }
  | { type: "glyphs"; glyphs: { glyph: HeroGlyphName; label: string }[] }
  | { type: "gold"; amount: number }
  | { type: "patch"; patch: WikiPatch }

export interface SearchLink {
  label: string
  to: string
  icon: WikiIconName
}

export interface SearchEntry {
  key: string
  kind: SearchKind
  name: string
  /** The internal path it opens, as `href` gives it. */
  to: string
  search: PreparedSearchable
  /** Among results that match as well, a lower order comes first. */
  order: number
  picture: SearchPicture
  note?: SearchNote
  /** A longer text: a piece of it shows when the search matched there, and the card of the best result shows it. */
  text?: string
  /**
   * Every word the search reads beyond the names, where that is more than `text` (an item's description, effects and
   * stats besides its short line): the piece shown for a result found only there comes from it.
   */
  found?: string
  /** Large artwork for the card of the best result. */
  art?: string
  /** A skin's hero and key, by which the card of the best result reads its large artwork. */
  skin?: { hero: string; key: string }
  /** The roles and lanes a hero's card names. */
  marks?: { glyph: HeroGlyphName; label: string }[]
  /** Pages next to it, such as a hero's skins and builds, offered on the card of the best result. */
  links?: SearchLink[]
  /** Out of the game now: it is still found, after what is in it. */
  retired?: boolean
  /** A hero's pages a search can ask for with its name ("build raz"), each with the name and address it opens. */
  parts?: Partial<Record<Exclude<HeroPart, "changes">, { name: string; to: string }>>
  /** What a search for something new finds here: a list of the newest heroes, an item the newest patch changed. */
  news?: readonly NewsSubject[]
  /** The section it is, for a search that names the section. */
  section?: SearchSection
}

export interface SearchSources {
  locale: string
  href: (path: string) => string
  heroes?: readonly HeroListItem[]
  /** What each hero is called in every language, so a hero is found by the name another market gives it. */
  names?: HeroNameIndex
  references?: RichTextSettings
  /** Every skin and every skill, by hero (03, hero search index). */
  index?: HeroSearchIndex
  modes?: readonly ModeCard[]
  warehouse: Partial<Record<WarehouseKind, readonly PublishedWarehouseRecord[]>>
  patches?: readonly WikiPatch[]
}

const WAREHOUSE_KIND: Record<WarehouseKind, SearchKind & GearKind> = {
  items: "item",
  enchantments: "enchantment",
  arcana: "arcana",
  spells: "spell",
}

const ARCANA_COLORS: Record<string, readonly [string, string]> = {
  RED: ["Ngọc đỏ", "Red arcana"],
  PURPLE: ["Ngọc tím", "Purple arcana"],
  GREEN: ["Ngọc xanh", "Green arcana"],
}

/** The sections a search for something new may name, by the key of their section. */
const SEARCH_SECTIONS: Partial<Record<string, SearchSection>> = {
  heroes: "heroes",
  skins: "skins",
  items: "items",
  updates: "updates",
}

/** The aliases of each reference, by kind and id, so a hero or an item is also found by them. */
function referenceAliases(references: RichTextSettings | undefined, locale: string) {
  const aliases = new Map<string, string[]>()
  const fallback = references?.fallbackLocale ?? "vi-VN"
  for (const entity of references?.entities ?? []) {
    const translation = referenceTranslation(entity, locale, fallback)
    if (translation)
      aliases.set(`${entity.kind}:${entity.id}`, [...translation.aliases, ...(translation.shortNames ?? [])])
  }
  return aliases
}

/** Every name of each hero, by its id. */
const heroNames = (index: HeroNameIndex | undefined) =>
  new Map(index?.heroes.map(({ heroId, names }) => [heroId, names.flatMap(({ name, aliases }) => [name, ...aliases])]))

function heroEntries(
  { heroes = [], names: index, href, locale }: SearchSources,
  aliases: Map<string, string[]>,
): SearchEntry[] {
  const named = heroNames(index)
  const otherNames = (id: string) => [...(aliases.get(`hero:${id}`) ?? []), ...(named.get(id) ?? [])]
  const t = localeText(locale)
  const holders = new Map(heroes.map((hero) => [hero.id, hero]))
  const label = (option: { label: string; english: string }) => t(option.label, option.english)
  // A hero that holds forms is found as each of its forms, never as itself: its picture is one form's (ADR-024).
  return libraryHeroes(heroes).map((hero) => {
    const holder = hero.holderId ? holders.get(hero.holderId) : undefined
    const lanes = HERO_POSITIONS.filter((option) => hero.positions?.includes(option.value))
    const roles = HERO_ROLES.filter((option) => hero.roles.includes(option.value))
    const nicknames = [hero.code, ...(hero.formerCodes ?? [])].flatMap((code) => HERO_NICKNAMES[code] ?? [])
    const page = hero.path ?? `/hero/${hero.code}`
    const build = buildPath(hero.code)
    const skins = href(`/skins?hero=${encodeURIComponent(holder?.code ?? hero.code)}`)
    const videos = `/videos?hero=${encodeURIComponent(hero.id)}`
    const name = hero.name
    return {
      key: `hero:${hero.id}`,
      kind: "hero",
      name,
      to: href(page),
      search: prepareSearchable({
        names: [hero.name, hero.code, ...(hero.formerCodes ?? []), ...otherNames(hero.id), ...nicknames],
        related: holder
          ? [holder.name, holder.code, ...otherNames(holder.id), ...(HERO_NICKNAMES[holder.code] ?? [])]
          : [],
      }),
      parts: {
        build: { name: t(`Build ${name}`, `${name} build`), to: href(build) },
        arcana: { name: t(`Bảng ngọc ${name}`, `${name} arcana`), to: href(`${build}?part=arcana`) },
        enchantments: { name: t(`Phù hiệu ${name}`, `${name} enchantments`), to: href(`${build}?part=enchantments`) },
        spell: { name: t(`Phụ trợ ${name}`, `${name} talent`), to: href(`${build}?part=spell`) },
        skins: { name: t(`Trang phục ${name}`, `${name} skins`), to: skins },
        videos: { name: t(`Video ${name}`, `${name} videos`), to: href(videos) },
        guide: { name: t(`Hướng dẫn ${name}`, `${name} guides`), to: href(`${videos}&show=guide`) },
        // The kit is the one part of the hero page an address scrolls to.
        kit: { name: t(`Kỹ năng ${name}`, `${name} abilities`), to: href(`${page}#wiki-kit-title`) },
      },
      order: 0,
      picture: { type: "image", src: hero.head?.currentVersion?.url, shape: "round" },
      note: { type: "glyphs", glyphs: lanes.map((option) => ({ glyph: option.glyph, label: label(option) })) },
      art: hero.portrait?.currentVersion?.url,
      marks: [...roles, ...lanes].map((option) => ({ glyph: option.glyph, label: label(option) })),
      links: [
        { label: t("Trang phục", "Skins"), icon: "skin", to: skins },
        { label: t("Build", "Builds"), icon: "builds", to: href(build) },
        { label: t("Video", "Videos"), icon: "video", to: href(videos) },
      ],
    } satisfies SearchEntry
  })
}

/**
 * The words of a skin's tier, with its hero's name, as players type them ("SSS tier raz", "raz SSS"): the word for a
 * tier, its letters, and the word for a skin sold for a limited time where its label is one.
 */
function skinTierWords(heroName: string, rank: SkinRankKey | null, rarity: string | undefined) {
  const limited = rarity?.includes(LIMITED_SKIN_CODE) ? SKIN_TIER_WORDS.limited : []
  if (!rank && !limited.length) return []
  const letters = rank ? [...SKIN_TIER_WORDS.tier, SKIN_RANK_LETTERS[rank]] : []
  return [[heroName, ...letters, ...limited].join(" ")]
}

function skinEntries({ index, href }: SearchSources): SearchEntry[] {
  return (index?.heroes ?? []).flatMap((hero) =>
    hero.skins.map((skin) => {
      const rank = skinRankOf(skin.rarity)
      return {
        key: `skin:${hero.id}:${skin.key}`,
        kind: "skin",
        name: skin.name,
        // The skins page opens the skin at once, among the skins of its hero.
        to: href(skinPath(skin.key, hero.code)),
        search: prepareSearchable({
          names: [skin.name, skin.key],
          related: [hero.name, `${hero.name} ${skin.name}`, hero.code, ...skinTierWords(hero.name, rank, skin.rarity)],
        }),
        // The finest skins first among those that match as well.
        order: rank ? SKIN_RANKS.indexOf(rank) : SKIN_RANKS.length,
        picture: { type: "portrait", src: skin.portrait?.url, focus: skin.portrait?.focalPoint },
        note: { type: "text", text: hero.name },
        art: skin.portrait?.url,
        skin: { hero: hero.code, key: skin.key },
      } satisfies SearchEntry
    }),
  )
}

/**
 * Where a skill sits in its hero's kit, in the words players use (the passive, ability 1 and 2, the ultimate), and the
 * other words they type for it.
 */
function skillPlace(slot: number | undefined, locale: string) {
  const t = localeText(locale)
  if (slot === 0) return { label: t("Nội tại", "Passive"), aliases: ["noi tai", "passive"] }
  if (!slot) return undefined
  const numbered = [`chieu ${slot}`, `skill ${slot}`]
  if (slot === 3) return { label: t("Chiêu cuối", "Ultimate"), aliases: ["ultimate", "ult", ...numbered] }
  return { label: t(`Chiêu ${slot}`, `Ability ${slot}`), aliases: numbered }
}

/**
 * Every skill of every hero, found by its own name and by its hero with its place in the kit ("airi ability 2"). It
 * opens the hero page at that skill, as the patch notes do.
 */
function skillEntries({ index, heroes = [], href, locale }: SearchSources): SearchEntry[] {
  const t = localeText(locale)
  const library = new Map(libraryHeroes(heroes).map((hero) => [hero.id, hero]))
  return (index?.heroes ?? []).flatMap((owner) => {
    const hero = library.get(owner.id)
    const page = hero?.path ?? `/hero/${owner.code}`
    return owner.skills.map((skill) => {
      const place = skillPlace(skill.slot, locale)
      const ways = place ? [place.label, ...place.aliases] : []
      return {
        key: `skill:${owner.id}:${skill.key}`,
        kind: "skill",
        name: skill.name,
        to: href(`${page}?skill=${encodeURIComponent(skill.key)}#wiki-kit-title`),
        search: prepareSearchable({
          names: [skill.name],
          related: [owner.name, owner.code, ...ways.map((way) => `${owner.name} ${way}`)],
        }),
        // The passive, then the abilities in their order, among skills that match as well.
        order: skill.slot ?? 4,
        picture: { type: "image", src: skill.icon ?? hero?.head?.currentVersion?.url, shape: "round" },
        note: {
          type: "text",
          text: place
            ? t(`${place.label} của ${owner.name}`, `${owner.name}'s ${place.label.toLowerCase()}`)
            : owner.name,
        },
      } satisfies SearchEntry
    })
  })
}

/** The stats of an entry by their shared names in both languages, so either language's word for a stat finds it. */
function statNames(entry: PublishedWarehouseRecord) {
  const stats = entry.kind === "items" || entry.kind === "arcana" ? (entry.content.stats ?? []) : []
  return stats.flatMap(({ key }) => {
    const shared = itemStatDefinitionByCode(key)
    return shared ? [shared.vi, shared.en] : []
  })
}

/**
 * Other names of an entry of the armory: its names in the other language, a talent's names from other games
 * (`SPELL_WORDS`), and the words players type for a word of an item's name (`ITEM_NAME_WORDS`).
 */
function otherNames(entry: PublishedWarehouseRecord, shown: string) {
  const names = entry.content.translations.map((translation) => translation.name).filter((name) => name !== shown)
  if (entry.kind === "spells") names.push(...(SPELL_WORDS[entry.code] ?? []))
  if (entry.kind === "items") {
    const words = new Set(foldSearchText(shown).split(/\s+/u))
    for (const { word, also } of ITEM_NAME_WORDS) if (words.has(foldSearchText(word))) names.push(...also)
  }
  return names
}

/** The newest published patch, whose changes a search for something new lists. */
function newestPatch(patches: readonly WikiPatch[] = []) {
  let newest: WikiPatch | undefined
  for (const patch of patches) if (patch.published && (!newest || patch.ordinal > newest.ordinal)) newest = patch
  return newest
}

function warehouseEntries(
  { warehouse, href, locale, patches }: SearchSources,
  aliases: Map<string, string[]>,
): SearchEntry[] {
  const t = localeText(locale)
  const newest = newestPatch(patches)
  // What the newest patch changed, as the patch notes read it from the armory (`usePublishedChanges`).
  const changed = (entry: PublishedWarehouseRecord) =>
    !!newest && entry.revision.cause === "GAME_PATCH" && entry.revision.effectiveFromPatchVariantId === newest.id
  return (Object.keys(WAREHOUSE_KIND) as WarehouseKind[]).flatMap((tab) => {
    const kind = WAREHOUSE_KIND[tab]
    return (warehouse[tab] ?? []).map((entry) => {
      const text = warehouseText(entry.content.translations, locale)
      const retired =
        !!entry.removedIn ||
        (entry.kind === "spells" && (entry.content.availability === "REMOVED" || !!entry.content.legacy))
      const price = entry.kind === "items" ? entry.content.price : undefined
      const color = entry.kind === "arcana" ? ARCANA_COLORS[entry.content.color ?? ""] : undefined
      const summary = plainText(text?.summary || text?.description)
      // The words a reader sees, without the tags of the rich text, which a search would otherwise find.
      const found = [
        plainText(text?.summary),
        plainText(text?.description),
        ...(text?.effects ?? []).map((effect) => effect.name),
        ...statNames(entry),
      ]
        .filter(Boolean)
        .join(" · ")
      const name = warehouseName(entry, locale)
      return {
        key: `${kind}:${entry.id}`,
        kind,
        name,
        to: href(warehousePath(tab, entry.code)),
        search: prepareSearchable({
          names: [name, entry.code, ...(aliases.get(`${kind}:${entry.id}`) ?? []), ...otherNames(entry, name)],
          text: found,
        }),
        // Finished items before their parts, among items that match as well.
        order: entry.kind === "items" ? 3 - (entry.content.tier ?? 3) : 0,
        picture: {
          type: "gear",
          gear: kind,
          src: warehouseImage(entry),
          branch: entry.kind === "enchantments" ? entry.content.branchCode : undefined,
        },
        note: price ? { type: "gold", amount: price } : color ? { type: "text", text: t(...color) } : undefined,
        text: summary || undefined,
        found: found || undefined,
        retired,
        news: changed(entry) ? (entry.kind === "items" ? ["items", "changes"] : ["changes"]) : undefined,
      } satisfies SearchEntry
    })
  })
}

function termEntries({ references, href, locale }: SearchSources): SearchEntry[] {
  const fallback = references?.fallbackLocale ?? "vi-VN"
  return (references?.entities ?? []).filter(inWikiGlossary).flatMap((entity) => {
    const translation = referenceTranslation(entity, locale, fallback)
    if (!translation) return []
    return [
      {
        key: `term:${entity.id}`,
        kind: "term",
        name: translation.name,
        to: href(`/terms/${encodeURIComponent(entity.id)}`),
        search: prepareSearchable({
          names: [translation.name, ...translation.aliases, ...(translation.shortNames ?? [])],
          text: plainText(translation.description),
        }),
        order: 0,
        picture: { type: "entity", entity },
        text: plainText(translation.description) || undefined,
      } satisfies SearchEntry,
    ]
  })
}

function modeEntries({ modes = [], href, locale }: SearchSources): SearchEntry[] {
  const t = localeText(locale)
  return modes.map((mode) => ({
    key: `mode:${mode.code}`,
    kind: "mode",
    name: mode.name,
    to: href(`/modes/${encodeURIComponent(mode.code)}`),
    search: prepareSearchable({ names: [mode.name, mode.code], text: mode.summary }),
    order: mode.order ?? 0,
    picture: mode.art?.url ? { type: "image", src: mode.art.url, shape: "square" } : { type: "icon", icon: "mode" },
    note: { type: "text", text: mode.group === "PVP" ? "PVP" : t("Giải trí", "Casual") },
    text: plainText(mode.summary) || undefined,
    art: mode.art?.url,
  }))
}

/** A patch's day as yyyy-mm-dd, from its regional date; a date without one gives nothing. */
const patchDay = (patch: WikiPatch) => /^(\d{4})-(\d{2})-(\d{2})/.exec(patch.regionalDate ?? "")

function updateEntries({ patches = [], href, locale }: SearchSources): SearchEntry[] {
  const t = localeText(locale)
  return patches
    .filter((patch) => patch.published)
    .map((patch) => {
      const day = patchDay(patch)
      // The day as readers write it: 26/11/2026 and 26/11.
      const days = day ? [`${day[3]}/${day[2]}/${day[1]}`, `${day[3]}/${day[2]}`, `${+day[3]!}/${+day[2]!}`] : []
      const title = patch.title?.trim()
      return {
        key: `update:${patch.id}`,
        kind: "update",
        name: title || (days[0] ? t(`Cập nhật ${days[0]}`, `Update ${days[0]}`) : patch.code),
        to: href(`/updates/${encodeURIComponent(patch.code)}`),
        search: prepareSearchable({ names: [title ?? "", ...days, patch.code], related: [t("Cập nhật", "Update")] }),
        // The newest first among those that match as well.
        order: -patch.ordinal,
        picture: { type: "icon", icon: "updates" },
        note: { type: "patch", patch },
      } satisfies SearchEntry
    })
}

function pageEntries({ href, locale }: SearchSources): SearchEntry[] {
  const t = localeText(locale)
  const sections = wikiSections.map((section) => {
    const [vi, en] = SECTION_NAMES[section.key]!
    return {
      key: `page:${section.key}`,
      kind: "page" as const,
      name: t(vi, en),
      to: href(section.path),
      search: prepareSearchable({ names: [vi, en, ...(SECTION_WORDS[section.key] ?? [])] }),
      order: 0,
      picture: { type: "icon" as const, icon: section.icon },
      section: SEARCH_SECTIONS[section.key],
    }
  })
  const [vi, en] = ["Máy chủ thử nghiệm", "Test server"] as const
  const testServer = {
    key: "page:test-server",
    kind: "page" as const,
    name: t(vi, en),
    to: href("/updates/test-server"),
    search: prepareSearchable({ names: [vi, en, ...(SECTION_WORDS.testServer ?? [])] }),
    order: 1,
    picture: { type: "icon" as const, icon: "flask" as const },
    section: "testServer" as const,
  }
  return [...sections, testServer]
}

/**
 * Lists the reader can open already filtered: heroes of a role or a lane, skins of a tier, equipment and arcana with a
 * stat. Only a name that starts with the search offers one, so they never crowd the results.
 */
function filterEntries({ href, locale, index }: SearchSources): SearchEntry[] {
  const t = localeText(locale)
  const heroFilters = [
    ...HERO_ROLES.map((option) => ({ option, key: "role", words: ROLE_WORDS[option.value] })),
    ...HERO_POSITIONS.map((option) => ({ option, key: "position", words: LANE_WORDS[option.value] })),
  ].map(({ option, key, words = [] }) => ({
    key: `filter:hero-${key}-${option.value}`,
    kind: "filter" as const,
    name: t(option.label, option.english),
    to: href(`/hero?${key}=${option.value}`),
    search: prepareSearchable({
      names: [option.label, option.english, option.short ?? "", option.shortEnglish ?? "", ...words],
    }),
    order: 0,
    picture: { type: "glyph" as const, glyph: option.glyph },
    note: { type: "text" as const, text: t("Tướng", "Heroes") },
  }))
  // The lists a search for something new opens: the newest heroes and skins, the heroes the newest patch changed.
  const [changedHeroes] = HERO_CHANGE
  const newest = [
    {
      key: "filter:hero-newest",
      kind: "filter" as const,
      name: t("Tướng mới ra", "Newest heroes"),
      to: href("/hero?sort=release"),
      search: prepareSearchable({ names: [t("Tướng mới ra", "Newest heroes")] }),
      order: 0,
      picture: { type: "icon" as const, icon: "hero" as const },
      note: { type: "text" as const, text: t("Tướng", "Heroes") },
      news: ["heroes"] as const,
    },
    ...(changedHeroes
      ? [
          {
            key: `filter:hero-changed-${changedHeroes.value}`,
            kind: "filter" as const,
            name: t(changedHeroes.label, changedHeroes.english),
            to: href(`/hero?changed=${changedHeroes.value}`),
            search: prepareSearchable({
              names: [
                changedHeroes.label,
                changedHeroes.english,
                changedHeroes.short ?? "",
                changedHeroes.shortEnglish ?? "",
              ],
            }),
            order: 1,
            picture: { type: "glyph" as const, glyph: changedHeroes.glyph },
            note: { type: "text" as const, text: t("Tướng", "Heroes") },
            news: ["heroes", "changes"] as const,
          },
        ]
      : []),
    {
      key: "filter:skin-newest",
      kind: "filter" as const,
      name: t("Trang phục mới ra", "Newest skins"),
      to: href("/skins?sort=release"),
      search: prepareSearchable({ names: [t("Trang phục mới ra", "Newest skins")] }),
      order: 2,
      picture: { type: "icon" as const, icon: "skin" as const },
      note: { type: "text" as const, text: t("Trang phục", "Skins") },
      news: ["skins"] as const,
    },
  ]
  const skins = (index?.heroes ?? []).flatMap((hero) =>
    hero.skins.map((skin) => ({ rarityCode: skin.rarity, badge: { group: skin.group } })),
  )
  const tiers = tierOptions(skins, index?.groups ?? [], locale).map((option) => {
    const name = option.kind === "rank" ? SKIN_RANK_LETTERS[option.rank] : option.name
    return {
      key: `filter:skin-tier-${option.value}`,
      kind: "filter" as const,
      name: option.kind === "rank" ? t(`Bậc ${name}`, `${name} tier`) : name,
      to: href(`/skins?tier=${encodeURIComponent(option.value)}`),
      search: prepareSearchable({ names: option.kind === "rank" ? [name, `bac ${name}`, `${name} tier`] : [name] }),
      order: 1,
      picture:
        option.kind === "rank"
          ? { type: "rank" as const, rank: option.rank }
          : { type: "icon" as const, icon: "skinTier" as const },
      note: { type: "text" as const, text: t("Trang phục", "Skins") },
    }
  })
  const stats = ITEM_STAT_FILTERS.flatMap((filter) =>
    (["items", "arcana"] as const).map((tab) => ({
      key: `filter:${tab}-${filter.key}`,
      kind: "filter" as const,
      name: t(filter.vi, filter.en),
      to: href(`${warehousePath(tab)}?stats=${filter.key}`),
      search: prepareSearchable({ names: [filter.vi, filter.en, ...(STAT_WORDS[filter.key] ?? [])] }),
      order: 2,
      picture: { type: "icon" as const, icon: tab === "items" ? ("items" as const) : ("arcana" as const) },
      note: { type: "text" as const, text: tab === "items" ? t("Trang bị", "Equipment") : t("Bảng ngọc", "Arcana") },
    })),
  )
  return [...heroFilters, ...newest, ...tiers, ...stats]
}

/** Everything the search can find, from the answers the Wiki keeps. */
export function searchEntries(sources: SearchSources): SearchEntry[] {
  const aliases = referenceAliases(sources.references, sources.locale)
  return [
    ...heroEntries(sources, aliases),
    ...skinEntries(sources),
    ...skillEntries(sources),
    ...warehouseEntries(sources, aliases),
    ...modeEntries(sources),
    ...termEntries(sources),
    ...updateEntries(sources),
    ...pageEntries(sources),
    ...filterEntries(sources),
  ]
}
