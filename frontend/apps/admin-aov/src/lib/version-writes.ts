/**
 * Where a change went: readers see it, or it waits in a draft someone already had open, whose other changes are not
 * this change's to publish.
 */
export type SavedTo = "published" | "draft"

interface Version {
  id: string
  rulesetId: string
  state: string
  publishedAt: string | null
  publicationSequence?: number | null
}

/** The version readers see now, whatever was newest when the page was opened, and the draft in the way if any. */
export function standing<V extends Version>(versions: readonly V[]) {
  const published = versions
    .filter(({ state }) => state === "PUBLISHED")
    .reduce<V | undefined>((newest, version) => {
      if (!newest) return version
      const later =
        (version.publishedAt ?? "").localeCompare(newest.publishedAt ?? "") ||
        (version.publicationSequence ?? 0) - (newest.publicationSequence ?? 0)
      return later > 0 ? version : newest
    }, undefined)
  if (!published) throw new Error("Mục này chưa xuất bản.")
  const draft = versions.find(({ state, rulesetId }) => state === "DRAFT" && rulesetId === published.rulesetId)
  return { published, draft }
}

/** Publishes a draft made for one change alone, and leaves no half-written draft behind when that fails. */
export async function publishOwn(write: () => Promise<unknown>, discard: () => Promise<unknown>) {
  try {
    await write()
  } catch (error) {
    // What matters is why the change was not saved, not that the clean-up failed too.
    await discard().catch(() => undefined)
    throw error
  }
}
