import type { PublicBuild } from "./hero-api"
import { BUILD_ITEM_SLOTS } from "@aov/ui/lib/build-items"
import { writeBuildLook, type BuildLook } from "./build-look.ts"

/**
 * A build of the armory's Build page, as its address keeps it: the hero in the path (`/warehouse/builds/<hero>`) and
 * the parts in the query, so a link shares the whole build. Items are `items=` codes in buying order, an empty slot
 * being an empty place between commas; `path=` holds the parts bought before each of them where a reader chose their own
 * (build-path.ts); enchantments `set=` five codes in the same way (build-set.ts); arcana `slots=` as the arcana page writes it
 * (`code*count`); the talent `spell=`. The hero page links its usual build here, so this lives outside the
 * armory feature.
 */
export const BUILD_TAB = "builds"

/** The query keys a build is kept in; anything else in the address is not part of the build. */
export const BUILD_KEYS = ["items", "path", "set", "slots", "spell"] as const
export type BuildKey = (typeof BUILD_KEYS)[number]
export type BuildQuery = Record<BuildKey, string | null>

/** The internal path of the Build page, for a hero or none. */
export const buildPath = (heroCode?: string | null) =>
  `/warehouse/${BUILD_TAB}${heroCode ? `/${encodeURIComponent(heroCode)}` : ""}`

/** The internal path and query of a build; with a look, of the build as it is shown to others. */
export function buildHref(heroCode: string | null | undefined, query: BuildQuery, look?: BuildLook | null) {
  const search = new URLSearchParams()
  for (const key of BUILD_KEYS) if (query[key]) search.set(key, query[key])
  for (const [key, value] of look ? writeBuildLook(look) : []) search.set(key, value)
  return `${buildPath(heroCode)}${search.size ? `?${search}` : ""}`
}

export const readBuildQuery = (params: URLSearchParams): BuildQuery => ({
  items: params.get("items") || null,
  path: params.get("path") || null,
  set: params.get("set") || null,
  slots: params.get("slots") || null,
  spell: params.get("spell") || null,
})

/** A build without a piece; a buying path is nothing without its items. */
export const isEmptyBuild = (query: BuildQuery) => BUILD_KEYS.every((key) => key === "path" || !query[key])

/** The codes of a part's slots as the address keeps them; the empty slots at the end are left out, and a part without a piece is null. */
export function writeBuildSlots(codes: readonly (string | null)[]) {
  return (
    codes
      .map((code) => code ?? "")
      .join(",")
      .replace(/,+$/, "") || null
  )
}

/** A recommended build as the address keeps it. A part the catalog cannot name in full is left out. */
export function buildQueryOf(build: PublicBuild): BuildQuery {
  const items = [...build.items].sort((a, b) => a.slot - b.slot)
  const set = [...build.enchantments].sort((a, b) => a.slot - b.slot).map((entry) => entry.code)
  const slots = build.arcana.filter((entry) => entry.code && entry.quantity > 0)
  return {
    items: writeBuildSlots(
      Array.from({ length: BUILD_ITEM_SLOTS }, (_, at) => items.find((item) => item.slot === at + 1)?.code ?? null),
    ),
    path: null,
    set: set.length === 5 && set.every(Boolean) ? set.join(",") : null,
    slots: slots.length
      ? slots.map((entry) => (entry.quantity === 1 ? entry.code : `${entry.code}*${entry.quantity}`)).join(",")
      : null,
    spell: build.spellCode,
  }
}

/**
 * Where an address of the armory from before the Build page goes: the arcana tab's page builder (`view=page`) and the
 * enchantment tab's set builder (`view=set`) are parts of the Build page now. Null for any other address.
 */
export function legacyBuildTarget(tab: string | undefined, search: string) {
  const params = new URLSearchParams(search)
  const view = params.get("view")
  const arcana = tab === "arcana" && view === "page"
  if (!arcana && !(tab === "enchantments" && view === "set")) return null
  const kept = new URLSearchParams()
  const key = arcana ? "slots" : "set"
  const value = params.get(key)
  if (value) kept.set(key, value)
  kept.set("part", arcana ? "arcana" : "enchantments")
  return `${buildPath()}?${kept}`
}
