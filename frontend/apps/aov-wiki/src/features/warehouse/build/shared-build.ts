import { ARCANA_PAGE_TIER } from "@aov/ui/lib/arcana-page"
import { localeText } from "@aov/ui/lib/locale-text"
import { wikiPrefix } from "@aov/ui/lib/wiki-routes"
import { warehouseName, warehouseText, type WarehouseContents } from "@aov/ui/lib/warehouse-content"
import { buildHref, buildPath, writeBuildSlots, type BuildQuery } from "../../../lib/build-address.ts"
import type { BuildLook } from "../../../lib/build-look.ts"
import type { HeroListItem } from "../../../lib/hero-api"
import { MAX_HERO_LEVEL, type SharedStat, type StatNumbers } from "../../../lib/hero-stat-analysis.ts"
import type { SkinEntry } from "../../../lib/skin-api"
import { buildMeta, sectionMeta, SITE_NAME, type PageMeta } from "../../../lib/seo/page-meta.ts"
import { cardLocale } from "../../../lib/share-cards.ts"
import { byColor, readArcanaPage, writeArcanaPage, type PageArcana } from "./arcana-page-model.ts"
import { loadoutArcana, loadoutEnchantments, loadoutItems } from "./build-loadout.ts"
import { readBuildItems, readBuildSet } from "./build-model.ts"
import { pathItemsOf, readBuildPath, writeBuildPath } from "./build-path.ts"
import { growsWithMagic, loadoutStats, type LoadoutStat } from "./loadout-stats.ts"

/**
 * A build as the preview of its link tells it: names in the page's language and pictures, nothing to click. The share
 * service (scripts/share) writes it into the page's head and draws it as the preview's picture.
 */
export interface SharedBuild {
  /** The build as its address keeps it, with only the pieces the catalog knows, so that one build has one address. */
  query: BuildQuery
  hero: SharedHero | null
  /** The six slots in buying order. */
  items: (SharedPiece | null)[]
  /** The three of the primary branch, then the two secondary ones, with the places left empty. */
  enchantments: (SharedPiece | null)[]
  arcana: (SharedPiece & { count: number })[]
  spell: SharedPiece | null
  /** How its maker shows it; a link from before looks, or one copied from the address bar, has none. */
  look: BuildLook | null
  /** The skin of the look, once it is known. */
  skin: SharedBuildSkin | null
}

/** A skin as the build it dresses shows it: the wide artwork, or the upright portrait of one without it. */
export interface SharedBuildSkin {
  skinKey: string
  name: string
  art?: SharedPicture
  /** The upright portrait, which always frames the face. */
  portrait?: string
}

export interface SharedPicture {
  url: string
  /** Where the hero stands in it, from 0 to 1 each way. */
  focalPoint?: { x: number; y: number } | null
  width?: number
  height?: number
}

export interface SharedPiece {
  name: string
  icon?: string
}

export interface SharedHero {
  id: string
  code: string
  name: string
  /** The hero's upright portrait. Their wide artwork is not in the hero list: whoever shows it reads it apart. */
  art?: string
  /** The round face of the hero, which tells who wears a skin. */
  head?: string
}

/** A catalog entry as the public API answers it. */
export interface SharedEntry<C> {
  id: string
  code: string
  content: C
  media?: Record<string, { currentVersion?: { url: string } | null } | null | undefined>
}

export type SharedCatalog = { [K in keyof WarehouseContents]: readonly SharedEntry<WarehouseContents[K]>[] }

/** The width and height of the preview's picture: the 1.91:1 that every app shows as a large card. */
export const SHARED_BUILD_CARD = { width: 1200, height: 630 }

/** Where the picture of a build is drawn: `/share/build/vi/violet.jpg?items=…`, or `build.jpg` for a build of no hero. */
export const SHARED_BUILD_PATH = "/share/build"
export const NO_HERO = "build"
/** The upright picture for a feed or a story, saved from the share sheet; a link always names the wide one. */
export const TALL_BUILD_CARD = { width: 1080, height: 1350 }
const TALL_PARAM = "tall"
export const isTallCard = (params: URLSearchParams) => params.has(TALL_PARAM)

/** The arcana a page is made of, as its rules and its sums read them. */
const arcanaOf = (catalog: SharedCatalog): PageArcana[] =>
  catalog.arcana
    .filter((entry) => entry.content.tier === ARCANA_PAGE_TIER)
    .map(({ code, content }) => ({
      code,
      color: content.color,
      stats: content.stats.map(({ key, value, unit }) => ({ key, value, unit: unit ?? null })),
    }))

/** Reads the build a link keeps, by the same rules as the page: what the catalog does not know is left out. */
export function readSharedBuild(
  query: BuildQuery,
  catalog: SharedCatalog,
  hero: SharedHero | null,
  locale: string,
  shown?: { look: BuildLook | null; skin: SharedBuildSkin | null },
): SharedBuild {
  const piece = (entry: SharedEntry<WarehouseContents[keyof WarehouseContents]>): SharedPiece => ({
    name: warehouseName(entry, locale),
    icon: (entry.content.iconAssetId && entry.media?.[entry.content.iconAssetId]?.currentVersion?.url) || undefined,
  })
  const itemOf = (code: string | null) => catalog.items.find((entry) => entry.code === code)
  const items = readBuildItems(query.items, (code) => {
    const entry = itemOf(code)
    return entry && { group: entry.content.categoryCode }
  }).map((code) => itemOf(code) ?? null)

  const codes = items.map((entry) => entry?.code ?? null)
  const pathItem = pathItemsOf(catalog.items)

  const enchantmentOf = (code: string | null) => catalog.enchantments.find((entry) => entry.code === code)
  const set = readBuildSet(query.set, (code) => !!enchantmentOf(code))
  const pageArcana = arcanaOf(catalog)
  const arcana = byColor(readArcanaPage(query.slots, pageArcana), pageArcana)
  const spell = catalog.spells.find((entry) => entry.code === query.spell)

  return {
    query: {
      items: writeBuildSlots(codes),
      path: writeBuildPath(readBuildPath(query.path, codes, pathItem), codes, pathItem).path,
      set: writeBuildSlots(set),
      slots: writeArcanaPage(arcana) || null,
      spell: spell?.code ?? null,
    },
    hero,
    items: items.map((entry) => entry && piece(entry)),
    enchantments: set.map((code) => {
      const entry = enchantmentOf(code)
      return entry ? piece(entry) : null
    }),
    arcana: arcana.map(({ id, count }) => ({
      ...piece(catalog.arcana.find((entry) => entry.code === id)!),
      count,
    })),
    spell: spell ? piece(spell) : null,
    // A skin nobody knows is left out of the address, as an unknown piece is.
    look: shown?.look ? { ...shown.look, skin: shown.skin?.skinKey ?? null } : null,
    skin: (shown?.look && shown.skin) || null,
  }
}

/** A hero of the public list as their build shows them. */
export const sharedHero = ({
  id,
  code,
  name,
  portrait,
  head,
}: Pick<HeroListItem, "id" | "code" | "name" | "portrait" | "head">): SharedHero => ({
  id,
  code,
  name,
  art: portrait?.currentVersion?.url,
  head: head?.currentVersion?.url,
})

/** A skin of the public list as the build it dresses shows it: its wide artwork, or the portrait where it has none. */
export function sharedBuildSkin({
  skinKey,
  name,
  art,
  portrait,
}: Pick<SkinEntry, "skinKey" | "name" | "art" | "portrait">): SharedBuildSkin {
  const [wide, upright] = [art?.currentVersion, portrait?.currentVersion]
  return { skinKey, name, art: wide ?? upright, portrait: upright?.url }
}

/** The hero's own stats, as the public API answers them, which a picture of the build adds its pieces to. */
export interface SharedStatSource {
  stats: readonly StatNumbers[]
  rules: readonly SharedStat[]
  kit?: Parameters<typeof growsWithMagic>[0]
  /** The stats no cap stops for the hero (`statsPastLimit`). */
  pastLimit?: readonly string[]
}

/** What the build's stats read at the last level, by the same sums as the page. */
export function sharedBuildStats(
  { items, set, slots }: BuildQuery,
  catalog: SharedCatalog,
  { stats, rules, kit, pastLimit }: SharedStatSource,
  locale: string,
): LoadoutStat[] {
  const item = new Map(catalog.items.map((entry) => [entry.code, entry]))
  const enchantment = new Map(catalog.enchantments.map((entry) => [entry.code, entry]))
  const codes = readBuildItems(items, (code) => {
    const entry = item.get(code)
    return entry && { group: entry.content.categoryCode }
  })
  return loadoutStats({
    level: MAX_HERO_LEVEL,
    hero: { stats, magic: growsWithMagic(kit), pastLimit },
    rules,
    items: loadoutItems(codes, (code) => item.get(code)?.content),
    enchantments: loadoutEnchantments(
      set,
      (code) => warehouseText(enchantment.get(code)?.content.translations ?? [], locale)?.description,
    ),
    arcana: loadoutArcana(slots, arcanaOf(catalog)),
  })
}

/**
 * The address of the build's picture, for a language named by the prefix of its addresses (`vi`). The picture does not
 * show the buying path, so builds that differ in it alone share one.
 */
export function sharedBuildPicture(build: SharedBuild, prefix: string, tall = false) {
  const search = buildHref(null, { ...build.query, path: null }, build.look).slice(buildPath().length)
  const file = `${SHARED_BUILD_PATH}/${prefix}/${encodeURIComponent(build.hero?.code ?? NO_HERO)}.jpg${search}`
  return tall ? `${file}${search ? "&" : "?"}${TALL_PARAM}=1` : file
}

/**
 * How a link to a build is described: its picture shows the build and its text names every piece, for the apps that
 * show text and for readers who cannot see the picture. The path keeps the build, unlike other pages: Facebook reads
 * the preview again from `og:url`, and without the build there it would show the hero's empty page.
 */
export function sharedBuildMeta(build: SharedBuild, locale: string): PageMeta {
  const text = localeText(locale)
  const page = build.hero ? buildMeta(build.hero, locale) : sectionMeta("builds", locale)
  const names = (pieces: readonly (SharedPiece | null)[]) => pieces.flatMap((piece) => piece?.name ?? []).join(", ")
  const parts = [
    [text("Trang bị", "Items"), names(build.items)],
    [text("Phụ trợ", "Talent"), build.spell?.name],
    [text("Phù hiệu", "Enchantments"), names(build.enchantments)],
    [text("Ngọc", "Arcana"), build.arcana.map((piece) => `${piece.name} ×${piece.count}`).join(", ")],
  ]
  const plain = build.hero ? page.heading : text("Build Liên Quân Mobile", "Arena of Valor build")
  const name = build.look?.name
  const heading = name ? `${name} — ${plain}` : plain
  return {
    ...page,
    title: name ? `${heading} | ${SITE_NAME}` : page.title,
    heading,
    description: [
      ...(build.look?.note ? [build.look.note.replace(/[^.!?…]$/u, "$&.")] : []),
      ...parts.flatMap(([part, named]) => (named ? [`${part}: ${named}.`] : [])),
    ].join(" "),
    path: buildHref(build.hero?.code, build.query, build.look),
    // The build's own picture, not the card of the Build section.
    card: undefined,
    image: {
      url: sharedBuildPicture(build, wikiPrefix(cardLocale(locale))),
      ...SHARED_BUILD_CARD,
      type: "image/jpeg",
      alt: heading,
    },
    noindex: true,
  }
}
