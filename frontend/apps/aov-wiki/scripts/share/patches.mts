/** What the share service knows of the patch notes: the patches of a language, and the notes of the ones asked for. */
import type { WikiLocale } from "@aov/ui/lib/wiki-routes"
import { knownSubjects, readSharedPatch, type SharedPatch } from "../../src/features/updates/shared-patch.ts"
import { TEST_PATCH_PARAM } from "../../src/lib/patch-address.ts"
import type { NoteSkill } from "../../src/lib/patch-note-lines.ts"
import { findPatch } from "../../src/lib/patch-places.ts"
import { TEST_SERVER_PAGE } from "../../src/lib/seo/page-meta.ts"
import { NOTE_DOMAINS, patchesNewestFirst } from "../../src/lib/seo/patch-notes.ts"
import { readPatchNotes, type ListedPatch } from "../patch-notes-api.mts"
import { apiReader, NotPublic, readPages } from "../public-api.mts"
import { FRESH_MS, renewed, RETRY_DELAY_MS, type ShareCatalog } from "./catalog.mts"
import { Recent } from "./recent.mts"

/** Notes kept at hand: a link is shared while its patch is new, so a few patches in each language cover most of them. */
const KEPT_NOTES = 24
const KEPT_SKILLS = 200

export interface SharePatches {
  /**
   * The patch an address of the notes opens, as its page finds it: by the name in the path, or by the query on the
   * test server's page, whose patch may have come out since. Null for a name no patch has.
   */
  find(name: string, query: URLSearchParams, locale: WikiLocale): Promise<SharedPatch | null>
  /** The abilities of a hero, or of a form, as the patch left them. */
  skills(heroId: string, shared: SharedPatch, locale: WikiLocale): Promise<readonly NoteSkill[]>
}

interface Lists {
  released: readonly ListedPatch[]
  onTest: readonly ListedPatch[]
}

export function sharePatches(
  apiBase: string,
  catalogOf: (locale: WikiLocale) => Promise<ShareCatalog>,
  freshMs = FRESH_MS,
): SharePatches {
  const readerOf = (locale: WikiLocale) => apiReader(apiBase, RETRY_DELAY_MS, locale)
  const listsOf = renewed(
    async (locale): Promise<Lists> => {
      const read = readerOf(locale)
      const [released, onTest] = await Promise.all([
        readPages<ListedPatch>(read, "/patches"),
        readPages<ListedPatch>(read, "/patches/test-server").catch((error: unknown) => {
          if (error instanceof NotPublic) return []
          throw error
        }),
      ])
      return { released: patchesNewestFirst(released), onTest }
    },
    freshMs,
    "The patches",
  )

  /** Keeps what a reading gave until it is old; a failed one is not kept, so the next asker reads again. */
  function kept<T>(limit: number) {
    const held = new Recent<{ value: Promise<T>; at: number }>(limit)
    return (key: string, read: () => Promise<T>) => {
      const known = held.get(key)
      if (known && Date.now() - known.at <= freshMs) return known.value
      const value = read().catch((error: unknown) => {
        held.delete(key)
        throw error
      })
      held.set(key, { value, at: Date.now() })
      return value
    }
  }
  const notes = kept<SharedPatch>(KEPT_NOTES)
  const skills = kept<readonly NoteSkill[]>(KEPT_SKILLS)

  return {
    async find(name, query, locale) {
      const { released, onTest } = await listsOf(locale)
      const wanted = name === TEST_SERVER_PAGE ? query.get(TEST_PATCH_PARAM) : name
      const out = wanted ? findPatch(wanted, released) : undefined
      const patch = out ?? (wanted ? findPatch(wanted, onTest) : (onTest[0] ?? released[0]))
      if (!patch) return null
      const isOnTest = !out && onTest.includes(patch)
      return notes(`${locale} ${isOnTest} ${patch.variantId}`, async () => {
        const domains = NOTE_DOMAINS.map(({ domain }) => domain)
        const [changes, catalog] = await Promise.all([
          readPatchNotes(readerOf(locale), patch, domains, isOnTest),
          catalogOf(locale),
        ])
        const armory = [...catalog.items, ...catalog.enchantments, ...catalog.arcana, ...catalog.spells]
        // Whether the patch has videos is not asked: a link to them describes the patch either way.
        return readSharedPatch(patch, changes, knownSubjects(catalog.heroes, armory), {
          onTest: isOnTest,
          videos: true,
        })
      })
    },
    skills(heroId, shared, locale) {
      const { variantId = "" } = shared.patch as ListedPatch
      return skills(`${locale} ${variantId} ${heroId}`, async () => {
        const read = async (version: Record<string, string>) => {
          try {
            const address = `/heroes/${encodeURIComponent(heroId)}`
            const hero = await readerOf(locale)<{ content: { skills?: { skills?: NoteSkill[] } | null } }>(
              address,
              version,
            )
            return hero.content.skills?.skills ?? []
          } catch (error) {
            if (error instanceof NotPublic) return null
            throw error
          }
        }
        // As the page of the test server reads them: a hero as it is today, one that is not out yet at the patch that
        // brings it in. Without a page at all, its changes are told without the names of its abilities.
        return (shared.onTest ? await read({}) : null) ?? (await read({ patchVariantId: variantId })) ?? []
      })
    },
  }
}
