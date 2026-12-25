/**
 * What the card of a section's page shows (ADR-067): the section's name and what it holds, and a few of its own
 * entries, chosen the same way on every reading so the card stays the same between changes to the catalog.
 */
import type { GameIconName } from "@aov/ui/lib/game-icon-paths"
import { localeText } from "@aov/ui/lib/locale-text"
import type { SharedSkin } from "../../src/components/shared-skin.ts"
import { sectionCardWords, type SectionKey } from "../../src/lib/seo/page-meta.ts"
import type { ShareCatalog } from "./catalog.mts"

/** How a picture stands on the card, as the Wiki shows that kind of entry. */
export type SectionShape = "tile" | "circle" | "stone" | "portrait"

export interface SectionPicture {
  url: string
  shape: SectionShape
}

export interface SectionCard {
  key: SectionKey
  name: string
  /** The game, which the section's name alone does not say. */
  game: string
  about: string
  /** The section's mark in the Wiki's menu, drawn large when the card has no pictures. */
  mark: GameIconName
  /** None for a section the catalog has no pictures of: its card is its words and its mark. */
  pictures: SectionPicture[]
}

/** The marks of the Wiki's menu (`wiki-icon.tsx`), by section. */
const SECTION_MARKS: Record<SectionKey, GameIconName> = {
  map: "compass",
  modes: "gamepad",
  heroes: "samurai-helmet",
  skins: "robe",
  items: "battle-gear",
  enchantments: "winged-emblem",
  arcana: "gem-pendant",
  spells: "magic-swirl",
  builds: "anvil-impact",
  updates: "tied-scroll",
  terms: "spell-book",
  videos: "clapperboard",
  officialLinks: "wax-seal",
  ranked: "podium-winner",
  battlePass: "book-cover",
  settings: "cog",
}

/** The most a card shows: four rows of three squares, or two rows of four portraits. */
const MOST_ICONS = 12
const MOST_PORTRAITS = 8

type Entry = { content: { iconAssetId: string | null }; media?: ShareCatalog["items"][number]["media"] }

const iconOf = (entry: Entry) =>
  (entry.content.iconAssetId && entry.media?.[entry.content.iconAssetId]?.currentVersion?.url) || undefined

/**
 * Takes one of each group in turn, the groups in their first entry's order, until `count` are taken, so a card shows
 * every kind before a second of any.
 */
export function inTurn<T>(rows: readonly T[], groupOf: (row: T) => string, count: number): T[] {
  const groups = new Map<string, T[]>()
  for (const row of rows) groups.set(groupOf(row), [...(groups.get(groupOf(row)) ?? []), row])
  const lists = [...groups.values()]
  const taken: T[] = []
  for (let round = 0; taken.length < count && lists.some((list) => list.length > round); round++)
    for (const list of lists) if (list[round] && taken.length < count) taken.push(list[round]!)
  return taken
}

const pictured = <T extends Entry>(rows: readonly T[], shape: SectionShape) =>
  rows.flatMap((row) => {
    const url = iconOf(row)
    return url ? [{ url, shape }] : []
  })

const highestTier = <T extends { content: { tier: number | null } }>(rows: readonly T[]) => {
  const top = Math.max(...rows.map((row) => row.content.tier ?? 0))
  return rows.filter((row) => (row.content.tier ?? 0) === top)
}

/** The finished items, the dearest of each shop group first, one group after another. */
function items(catalog: ShareCatalog, count: number) {
  const rows = highestTier(catalog.items.filter((row) => iconOf(row)))
  const dearest = [...rows].sort((a, b) => (b.content.price ?? 0) - (a.content.price ?? 0))
  return pictured(
    inTurn(dearest, (row) => row.content.categoryCode ?? "", count),
    "tile",
  )
}

/** The enchantments of the highest tier, a branch after another. */
const enchantments = (catalog: ShareCatalog, count: number) =>
  pictured(
    inTurn(highestTier(catalog.enchantments.filter((row) => iconOf(row))), (row) => row.content.branchCode, count),
    "circle",
  )

/** The arcana of the highest tier, a color after another. */
const arcana = (catalog: ShareCatalog, count: number) =>
  pictured(
    inTurn(highestTier(catalog.arcana.filter((row) => iconOf(row))), (row) => row.content.color, count),
    "stone",
  )

/** The talents a player can pick now, in the game's order. */
const spells = (catalog: ShareCatalog, count: number) =>
  pictured(
    catalog.spells
      .filter((row) => row.content.availability !== "REMOVED" && !row.content.legacy && iconOf(row))
      .sort((a, b) => a.content.displayOrder - b.content.displayOrder)
      .slice(0, count),
    "circle",
  )

/** Heroes of every role, one role after another. */
function heroes(catalog: ShareCatalog) {
  const shown = catalog.heroes.filter((hero) => hero.portrait?.currentVersion?.url)
  return inTurn(shown, (hero) => hero.roles?.[0] ?? "", MOST_PORTRAITS).map((hero) => ({
    url: hero.portrait!.currentVersion!.url,
    shape: "portrait" as const,
  }))
}

/** The newest skins. */
function skins(all: Iterable<SharedSkin>) {
  return [...all]
    .filter((skin) => skin.portrait?.currentVersion?.url && skin.release?.releasedOn)
    .sort((a, b) => b.release!.releasedOn.localeCompare(a.release!.releasedOn) || a.skinKey.localeCompare(b.skinKey))
    .slice(0, MOST_PORTRAITS)
    .map((skin) => ({ url: skin.portrait!.currentVersion!.url, shape: "portrait" as const }))
}

/** What a build is made of: items first, then an enchantment, an arcana and a talent of each kind. */
const builds = (catalog: ShareCatalog) => [
  ...items(catalog, 6),
  ...enchantments(catalog, 2),
  ...arcana(catalog, 2),
  ...spells(catalog, 2),
]

/** The pictures of a section, of the catalog of its language; the skins are read only for their own section. */
export function sectionPictures(
  key: SectionKey,
  catalog: ShareCatalog,
  skinsOf: () => Iterable<SharedSkin>,
): SectionPicture[] {
  switch (key) {
    case "heroes":
      return heroes(catalog)
    case "skins":
      return skins(skinsOf())
    case "items":
      return items(catalog, MOST_ICONS)
    case "enchantments":
      return enchantments(catalog, MOST_ICONS)
    case "arcana":
      return arcana(catalog, MOST_ICONS)
    case "spells":
      return spells(catalog, MOST_ICONS)
    case "builds":
      return builds(catalog)
    default:
      return []
  }
}

/** A section's card in a language its pictures are drawn in (`cardLocale`). */
export function sectionCardOf(key: SectionKey, locale: string, pictures: SectionPicture[]): SectionCard {
  const [name, about] = sectionCardWords(key, locale)
  const game = localeText(locale)("Liên Quân Mobile", "Arena of Valor")
  return { key, name, game, about, mark: SECTION_MARKS[key], pictures }
}
