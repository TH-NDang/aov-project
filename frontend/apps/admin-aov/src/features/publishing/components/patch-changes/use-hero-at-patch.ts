import { useQuery } from "@tanstack/react-query"
import { backendRequest } from "@/app/auth/session"
import { createPublishingApi, publishingKeys } from "@/lib/api/publishing-api"
import type { Revision } from "@/lib/hero-types"
import type { PublicationOverview } from "../../api/publication-overview"
import { selectCatalogRevisions } from "../../model/catalog/catalog-data"
import type { RecordedChangeSet } from "./patch-change-lines"

const api = createPublishingApi(backendRequest)

/** The latest published revision of the ruleset is the snapshot whose keys patch notes refer to. */
function latestPublished(revisions: readonly Revision[], rulesetId: string) {
  return revisions
    .filter((revision) => revision.state === "PUBLISHED" && revision.rulesetId === rulesetId)
    .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "") || b.revisionNo - a.revisionNo)[0]
}

/**
 * The hero content a patch change is read against: the revision it led to, or the one in force at the patch; for a hero
 * without either, the latest published one. It names the skills of the lines and draws their icons.
 * `content` is null for a hero without a published revision.
 */
export function useHeroAtPatch(
  heroId: string,
  change: RecordedChangeSet | undefined,
  overview: PublicationOverview,
  variantId: string,
) {
  const revisions = useQuery({
    queryKey: publishingKeys.revisions(heroId),
    queryFn: () => api.revisions(heroId),
    enabled: !!heroId && !change?.toHeroRevisionId,
    staleTime: 30_000,
  })
  const rulesetId = overview.variants.find((variant) => variant.id === variantId)?.rulesetId ?? ""
  const all = revisions.data ?? []
  const inForce = change && selectCatalogRevisions(all, overview, { seasonId: "", variantId })[0]
  const revisionId = change?.toHeroRevisionId ?? (inForce ?? latestPublished(all, rulesetId))?.id
  const reference = useQuery({
    queryKey: publishingKeys.preview(heroId, revisionId ?? ""),
    queryFn: () => api.read(heroId, revisionId!),
    enabled: !!heroId && !!revisionId,
    staleTime: 60_000,
  })
  const reading = revisionId ? reference : revisions
  return { content: reference.data?.content ?? null, isPending: !!heroId && reading.isPending, error: reading.error }
}
