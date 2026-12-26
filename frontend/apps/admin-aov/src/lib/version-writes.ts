import type { components } from "@/features/publishing/generated/hero-api"
import { patchOrder } from "./patch-order"

type PublicationOverview = components["schemas"]["PublicationOverview"]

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
  publicationSequence: number | null
  /** None for a version from before the patches were known. */
  effectiveFromPatchVariantId: string | null
}

/**
 * The version readers have now, whatever was newest when the page was opened, and the draft in the way if any. A patch
 * still on the test server is newer than the one in play, so its version is taken only for an entry without another.
 * The server chooses alike for the pages that list every entry (`ReachedPatches.current`).
 */
export function standing<V extends Version>(versions: readonly V[], patches: PublicationOverview) {
  const orders = new Map(versions.map(({ rulesetId }) => [rulesetId, patchOrder(patches, rulesetId)]))
  const place = (version: V) => {
    const { current, at, isLater } = orders.get(version.rulesetId)!
    const patch = version.effectiveFromPatchVariantId
    return { played: Number(!!current && !isLater(patch)), patch: at(patch) }
  }
  const byAge = (a: V, b: V) => {
    const [first, second] = [place(a), place(b)]
    if (first.played !== second.played) return first.played - second.played
    // Patches are ordered within a ruleset only.
    if (a.rulesetId !== b.rulesetId) return (a.publishedAt ?? "").localeCompare(b.publishedAt ?? "")
    return first.patch - second.patch || (a.publicationSequence ?? 0) - (b.publicationSequence ?? 0)
  }
  const published = versions
    .filter(({ state }) => state === "PUBLISHED")
    .sort(byAge)
    .at(-1)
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
