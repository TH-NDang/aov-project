/** What the share service knows of the game: the public catalog of one language, read again every few minutes. */
import { wikiSlugLookup, type WikiLocale, type WikiSlugEntry, type WikiSlugLookup } from "@aov/ui/lib/wiki-routes"
import type { SharedCatalog } from "../../src/features/warehouse/build/shared-build.ts"
import type { HeroListItem } from "../../src/lib/hero-api.ts"
import { apiReader, readPages, type Reader, type Slice } from "../public-api.mts"

export interface ShareCatalog extends SharedCatalog {
  heroes: readonly HeroListItem[]
  /** Finds the hero an address names by its slug. */
  lookup: WikiSlugLookup
}

const FRESH_MS = 5 * 60_000
/** A preview is asked for by an app that waits a few seconds at most, so a failing read is not tried for long. */
const RETRY_DELAY_MS = 200

async function readCatalog(read: Reader): Promise<ShareCatalog> {
  const [heroes, items, enchantments, arcana, spells, archived, slugs] = await Promise.all([
    readPages<HeroListItem>(read, "/heroes", (body) => (body as { page: Slice<HeroListItem> }).page),
    readPages<ShareCatalog["items"][number]>(read, "/items"),
    readPages<ShareCatalog["enchantments"][number]>(read, "/enchantments"),
    readPages<ShareCatalog["arcana"][number]>(read, "/arcana"),
    readPages<ShareCatalog["spells"][number]>(read, "/spells"),
    // An old link may still name a talent the game has retired.
    readPages<ShareCatalog["spells"][number]>(read, "/spells/archived"),
    read<{ entries: WikiSlugEntry[] }>("/slugs", {}, false),
  ])
  return {
    heroes,
    items,
    enchantments,
    arcana,
    spells: [...spells, ...archived],
    lookup: wikiSlugLookup(slugs.entries),
  }
}

/**
 * The catalog of a language. The first caller waits for it; later ones get the one at hand, which is read again behind
 * them once it is old, and stays when that reading fails.
 */
export function shareCatalogs(apiBase: string, freshMs = FRESH_MS) {
  const known = new Map<WikiLocale, { catalog: ShareCatalog; at: number }>()
  const reading = new Map<WikiLocale, Promise<ShareCatalog>>()

  function renew(locale: WikiLocale) {
    const started = reading.get(locale)
    if (started) return started
    const next = readCatalog(apiReader(apiBase, RETRY_DELAY_MS, locale))
      .then((catalog) => {
        known.set(locale, { catalog, at: Date.now() })
        return catalog
      })
      .finally(() => reading.delete(locale))
    reading.set(locale, next)
    return next
  }

  return async (locale: WikiLocale): Promise<ShareCatalog> => {
    const held = known.get(locale)
    if (!held) return renew(locale)
    if (Date.now() - held.at > freshMs)
      renew(locale).catch((error: unknown) => console.error("The catalog could not be read again:", error))
    return held.catalog
  }
}
