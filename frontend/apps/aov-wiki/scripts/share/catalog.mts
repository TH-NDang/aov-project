/** What the share service knows of the game: the public catalog of one language, read again every few minutes. */
import { wikiSlugLookup, type WikiLocale, type WikiSlugEntry, type WikiSlugLookup } from "@aov/ui/lib/wiki-routes"
import type { SharedGuide } from "../../src/features/modes/shared-lineup.ts"
import type { SharedCatalog } from "../../src/features/warehouse/build/shared-build.ts"
import type { HeroListItem } from "../../src/lib/hero-api.ts"
import { loadPhrases } from "../../src/locales/index.ts"
import { apiReader, NotPublic, readPages, type Reader, type Slice } from "../public-api.mts"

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
    // The words of the cards come with the catalog they are drawn from.
    const next = Promise.all([readCatalog(apiReader(apiBase, RETRY_DELAY_MS, locale)), loadPhrases(locale)])
      .then(([catalog]) => {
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

/**
 * The published guide of a mode with one (the auto-chess mode), read again every few minutes as the catalog is; null
 * for a mode without one. Guides have no language variant.
 */
export function shareGuides(apiBase: string, freshMs = FRESH_MS) {
  const read = apiReader(apiBase, RETRY_DELAY_MS, "vi-VN")
  const known = new Map<string, { guide: Promise<SharedGuide | null>; at: number }>()
  return (code: string): Promise<SharedGuide | null> => {
    const held = known.get(code)
    if (held && Date.now() - held.at <= freshMs) return held.guide
    const guide = read<SharedGuide>(`/game-modes/${encodeURIComponent(code)}/auto-chess`, {}, false).catch(
      (error: unknown) => {
        if (error instanceof NotPublic) return null
        // A failed reading keeps the last guide, and is tried again by the next asker.
        if (held) known.set(code, held)
        else known.delete(code)
        if (held) return held.guide
        throw error
      },
    )
    known.set(code, { guide, at: Date.now() })
    return guide
  }
}
