/** What the share service knows of the game: the public catalog of one language, read again every few minutes. */
import {
  DEFAULT_WIKI_LOCALE,
  wikiSlugLookup,
  type WikiLocale,
  type WikiSlugEntry,
  type WikiSlugLookup,
} from "@aov/ui/lib/wiki-routes"
import type { SharedSkin } from "../../src/components/shared-skin.ts"
import type { SharedGuide } from "../../src/features/modes/shared-lineup.ts"
import type { SharedCatalog, SharedPicture } from "../../src/features/warehouse/build/shared-build.ts"
import type { HeroKitIndex } from "@aov/ui/lib/build-fit"
import type { HeroDetail, HeroListItem, HeroReleaseIndex, HeroStatIndex, HeroStatRule } from "../../src/lib/hero-api.ts"
import { STATIC_REGION } from "../../src/lib/seo/static-pages.ts"
import type { WarehouseGroup } from "../../src/lib/warehouse-types.ts"
import { loadPhrases } from "../../src/locales/index.ts"
import { apiReader, NotPublic, readPages, readSkins, type Reader, type Slice } from "../public-api.mts"

export interface ShareCatalog extends SharedCatalog {
  heroes: readonly HeroListItem[]
  /** The enchantments' branches, with their emblems; none when they could not be read. */
  branches?: readonly WarehouseGroup[]
  /** When each hero came out in the market the pages are written for; none when it could not be read. */
  heroReleases?: HeroReleaseIndex["releases"]
  /** Every hero's own stats, which a build's picture adds its pieces to; null when they could not be read. */
  stats?: { heroes: HeroStatIndex["heroes"]; rules: readonly HeroStatRule[]; kits: HeroKitIndex["heroes"] } | null
  /** Finds the hero an address names by its slug. */
  lookup: WikiSlugLookup
}

export const FRESH_MS = 5 * 60_000
/** A preview is asked for by an app that waits a few seconds at most, so a failing read is not tried for long. */
export const RETRY_DELAY_MS = 200

/** The same three readings as the Build page's; only a build's picture tells stats, so it alone goes without them. */
async function readStats(read: Reader): Promise<ShareCatalog["stats"]> {
  try {
    const [index, rules, kits] = await Promise.all([
      read<HeroStatIndex>("/hero-stats", { region: STATIC_REGION }, false),
      read<HeroStatRule[]>("/hero-stat-rules", {}, false),
      read<HeroKitIndex>("/hero-kits", { region: STATIC_REGION }, false),
    ])
    return { heroes: index.heroes, rules, kits: kits.heroes }
  } catch {
    return null
  }
}

async function readCatalog(read: Reader, locale: WikiLocale): Promise<ShareCatalog> {
  const [heroes, items, enchantments, arcana, spells, archived, slugs, branches, heroReleases, stats] =
    await Promise.all([
      readPages<HeroListItem>(read, "/heroes", (body) => (body as { page: Slice<HeroListItem> }).page),
      readPages<ShareCatalog["items"][number]>(read, "/items"),
      readPages<ShareCatalog["enchantments"][number]>(read, "/enchantments"),
      readPages<ShareCatalog["arcana"][number]>(read, "/arcana"),
      readPages<ShareCatalog["spells"][number]>(read, "/spells"),
      // An old link may still name a talent the game has retired.
      readPages<ShareCatalog["spells"][number]>(read, "/spells/archived"),
      read<{ entries: WikiSlugEntry[] }>("/slugs", {}, false),
      // Only the card of the enchantments' page shows them, so it alone goes without them when they cannot be read.
      read<WarehouseGroup[]>("/enchantment-branches", { locale }, false).catch(() => []),
      // Only the heroes' card puts the newest first; without the dates it shows every role in turn.
      read<HeroReleaseIndex>("/hero-releases", { region: STATIC_REGION }, false)
        .then((index) => index.releases)
        .catch(() => []),
      readStats(read),
    ])
  return {
    heroes,
    items,
    enchantments,
    arcana,
    spells: [...spells, ...archived],
    branches,
    heroReleases,
    stats,
    lookup: wikiSlugLookup(slugs.entries),
  }
}

/**
 * What a language's readings give. The first caller waits for one; later ones get the one at hand, which is read again
 * behind them once it is old, and stays when that reading fails.
 */
export function renewed<T>(read: (locale: WikiLocale) => Promise<T>, freshMs: number, what: string) {
  const known = new Map<WikiLocale, { value: T; at: number }>()
  const reading = new Map<WikiLocale, Promise<T>>()

  function renew(locale: WikiLocale) {
    const started = reading.get(locale)
    if (started) return started
    // The words of what a link shows come with the reading they are drawn from.
    const next = Promise.all([read(locale), loadPhrases(locale)])
      .then(([value]) => {
        known.set(locale, { value, at: Date.now() })
        return value
      })
      .finally(() => reading.delete(locale))
    reading.set(locale, next)
    return next
  }

  return async (locale: WikiLocale): Promise<T> => {
    const held = known.get(locale)
    if (!held) return renew(locale)
    if (Date.now() - held.at > freshMs)
      renew(locale).catch((error: unknown) => console.error(`${what} could not be read again:`, error))
    return held.value
  }
}

/** The catalog of a language. */
export const shareCatalogs = (apiBase: string, freshMs = FRESH_MS) =>
  renewed((locale) => readCatalog(apiReader(apiBase, RETRY_DELAY_MS, locale), locale), freshMs, "The catalog")

/**
 * Every skin of a language by its key, with only what its preview tells. They are apart from the catalog, which builds
 * and armory pages are described from, so that no one waits for the longest list of the Wiki but a link to a skin.
 */
export const shareSkins = (apiBase: string, freshMs = FRESH_MS) =>
  renewed(
    async (locale) => {
      const skins = await readSkins<SharedSkin>(apiReader(apiBase, RETRY_DELAY_MS, locale))
      return new Map(
        skins.map(({ skinKey, name, heroCode, heroName, heroHead, badge, release, art, portrait }) => [
          skinKey,
          { skinKey, name, heroCode, heroName, heroHead, badge, release, art, portrait } satisfies SharedSkin,
        ]),
      )
    },
    freshMs,
    "The skins",
  )

/** What single entries answer, each read when it is asked for and again once it is old; null for one not public. */
function renewedEntries<T>(freshMs: number) {
  const known = new Map<string, { value: Promise<T | null>; at: number }>()
  return (key: string, read: () => Promise<T | null>): Promise<T | null> => {
    const held = known.get(key)
    if (held && Date.now() - held.at <= freshMs) return held.value
    const value = read().catch((error: unknown) => {
      if (error instanceof NotPublic) return null
      // A failed reading keeps the last answer, and is tried again by the next asker.
      if (held) known.set(key, held)
      else known.delete(key)
      if (held) return held.value
      throw error
    })
    known.set(key, { value, at: Date.now() })
    return value
  }
}

/**
 * The published guide of a mode with one (the auto-chess mode), read again every few minutes as the catalog is; null
 * for a mode without one.
 */
export function shareGuides(apiBase: string, freshMs = FRESH_MS) {
  const guides = renewedEntries<SharedGuide>(freshMs)
  return (code: string, locale: WikiLocale) =>
    guides(`${locale} ${code}`, () =>
      apiReader(apiBase, RETRY_DELAY_MS, locale)<SharedGuide>(
        `/game-modes/${encodeURIComponent(code)}/auto-chess`,
        { locale },
        false,
      ),
    )
}

/** The wide artwork of a hero, which only the hero's own answer has; null for a hero without one. */
export function shareHeroArt(apiBase: string, freshMs = FRESH_MS) {
  const artworks = renewedEntries<SharedPicture>(freshMs)
  const read = apiReader(apiBase, RETRY_DELAY_MS, DEFAULT_WIKI_LOCALE)
  return (id: string) =>
    artworks(id, () =>
      read<HeroDetail>(`/heroes/${encodeURIComponent(id)}`).then((hero) => hero.media.SPLASH?.currentVersion ?? null),
    )
}
