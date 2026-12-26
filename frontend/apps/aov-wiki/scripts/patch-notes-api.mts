/** Reads what a patch changed, for the pages written ahead and for the previews of links into the notes. */
import type { NoteRow } from "../src/lib/patch-note-lines.ts"
import type { PatchLike } from "../src/lib/seo/page-meta.ts"
import type { NoteDomain, PatchNotes } from "../src/lib/seo/patch-notes.ts"
import { NotPublic, readPages, type Reader } from "./public-api.mts"

/** A patch as the lists of the public API name it. */
export interface ListedPatch extends PatchLike {
  id?: string
  variantId?: string
}

/** What a patch changed in the given domains; a patch withdrawn meanwhile, or gone from the test server, has none. */
export async function readPatchNotes(
  read: Reader,
  patch: ListedPatch,
  domains: readonly NoteDomain[],
  testServer: boolean,
): Promise<PatchNotes> {
  if (!patch.variantId || (!testServer && !patch.id)) return {}
  const address = testServer
    ? `/patches/test-server/${encodeURIComponent(patch.variantId)}/changes`
    : `/patches/${encodeURIComponent(patch.id!)}/changes`
  const notes: PatchNotes = {}
  for (const domain of domains) {
    try {
      const rows = await readPages<NoteRow>(read, address, undefined, {
        params: { domain, ...(testServer ? {} : { patchVariantId: patch.variantId }) },
      })
      if (rows.length) notes[domain] = rows
    } catch (error) {
      if (error instanceof NotPublic) return {}
      throw error
    }
  }
  return notes
}
