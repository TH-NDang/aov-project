import { ARCANA_PAGE_TIER } from "@aov/ui/lib/arcana-page"
import { localeText } from "@aov/ui/lib/locale-text"
import { wikiPrefix } from "@aov/ui/lib/wiki-routes"
import { warehouseName, type WarehouseContents } from "@aov/ui/lib/warehouse-content"
import { buildHref, buildPath, writeBuildSlots, type BuildQuery } from "../../../lib/build-address.ts"
import { buildMeta, sectionMeta, type PageMeta } from "../../../lib/seo/page-meta.ts"
import { cardLocale } from "../../../lib/share-cards.ts"
import { byColor, readArcanaPage, writeArcanaPage, type PageArcana } from "./arcana-page-model.ts"
import { readBuildItems, readBuildSet } from "./build-model.ts"
import { pathItemsOf, readBuildPath, writeBuildPath } from "./build-path.ts"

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
}

export interface SharedPiece {
  name: string
  icon?: string
}

export interface SharedHero {
  code: string
  name: string
  art?: string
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

/** Reads the build a link keeps, by the same rules as the page: what the catalog does not know is left out. */
export function readSharedBuild(
  query: BuildQuery,
  catalog: SharedCatalog,
  hero: SharedHero | null,
  locale: string,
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
  const pool = catalog.arcana.filter((entry) => entry.content.tier === ARCANA_PAGE_TIER)
  const pageArcana: PageArcana[] = pool.map(({ code, content }) => ({
    code,
    color: content.color,
    stats: content.stats.map(({ key, value, unit }) => ({ key, value, unit: unit ?? null })),
  }))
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
      ...piece(pool.find((entry) => entry.code === id)!),
      count,
    })),
    spell: spell ? piece(spell) : null,
  }
}

/**
 * The address of the build's picture, for a language named by the prefix of its addresses (`vi`). The picture does not
 * show the buying path, so builds that differ in it alone share one.
 */
export function sharedBuildPicture(build: SharedBuild, prefix: string) {
  const search = buildHref(null, { ...build.query, path: null }).slice(buildPath().length)
  return `${SHARED_BUILD_PATH}/${prefix}/${encodeURIComponent(build.hero?.code ?? NO_HERO)}.jpg${search}`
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
  const heading = build.hero ? page.heading : text("Build Liên Quân Mobile", "Arena of Valor build")
  return {
    ...page,
    heading,
    description: parts.flatMap(([part, named]) => (named ? [`${part}: ${named}.`] : [])).join(" "),
    path: buildHref(build.hero?.code, build.query),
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
