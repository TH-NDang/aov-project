import { queryOptions, type QueryClient } from "@tanstack/react-query"
import { backendRequest } from "@/app/auth/session"
import { publishingKeys } from "@/lib/api/publishing-api"
import type { ChangeSource } from "@/lib/hero-types"
import type { RecordedChangeSet } from "../components/patch-changes/patch-change-lines"
import { changedParts, draftContent, draftKind, type HeroDraft } from "../model/patch-changes/hero-draft"

const send = <T>(path: string, method: "POST" | "PUT", body: unknown) =>
  backendRequest<T>(path, { method, body: JSON.stringify(body) })

/** The heroes a patch changed, in the order the Wiki lists them. */
export const heroChangesOptions = (variantId: string, locale: string) =>
  queryOptions({
    queryKey: publishingKeys.patchChanges(variantId, locale),
    queryFn: ({ signal }) =>
      backendRequest<RecordedChangeSet[]>(
        `/admin/patch-variants/${variantId}/hero-changes?locale=${encodeURIComponent(locale)}`,
        { signal },
      ),
    enabled: !!variantId,
    staleTime: 60_000,
  })

export const orderHeroChanges = (variantId: string, changeSetIds: string[]) =>
  send<void>(`/admin/patch-variants/${variantId}/hero-changes/order`, "PUT", { changeSetIds })

export interface HeroChangeTarget {
  variantId: string
  heroId: string
  locale: string
  /** What is recorded now; none for a hero the patch does not hold yet. */
  change?: RecordedChangeSet
  /** The snapshots the change was read from, for one that does not come from patch notes. */
  snapshots?: { from: string | null; to: string }
}

/**
 * Writes what a draft changed about one hero in one patch: its lines and summary, its assessment, then the developer's
 * reason. Each is a request of its own, so after a failure the parts already written no longer differ and saving again
 * sends only the rest.
 */
export async function saveHeroChange(
  { variantId, heroId, locale, change, snapshots }: HeroChangeTarget,
  draft: HeroDraft,
) {
  const parts = changedParts(change, draft, locale)
  const kind = draftKind(draft)
  let id = change?.id
  if (id === undefined) {
    const source: ChangeSource = snapshots ? "SNAPSHOT" : "PATCH_NOTES"
    const created = await send<{ id: string }>(`/admin/patch-variants/${variantId}/hero-changes`, "POST", {
      ...draftContent(draft, locale),
      heroId,
      sourceKind: source,
      fromHeroRevisionId: snapshots?.from ?? null,
      toHeroRevisionId: snapshots?.to ?? null,
      introducesHero: kind === "RELEASE",
    })
    id = created.id
  } else if (parts.content) await send<void>(`/admin/hero-changes/${id}`, "PUT", draftContent(draft, locale))
  if (parts.kind)
    await send(`/admin/hero-changes/${id}/assessment`, "PUT", {
      kind,
      expectedVersion: change?.assessmentVersion ?? 0,
    })
  if (parts.reason)
    await send(`/admin/hero-changes/${id}/reasons/${encodeURIComponent(locale)}`, "PUT", {
      reason: draft.reason.trim(),
      expectedVersion: change?.reason?.locale === locale ? change.reason.version : 0,
    })
}

/** Every view that reads a hero's patch changes: the lists of patches, the hero catalog and the hero's own history. */
export const refreshHeroChanges = (client: QueryClient, heroId: string) =>
  Promise.all(
    [publishingKeys.allPatchChanges, publishingKeys.heroes, publishingKeys.patchViews(heroId)].map((queryKey) =>
      client.invalidateQueries({ queryKey }),
    ),
  )
