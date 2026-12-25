import { queryOptions } from "@tanstack/react-query"
import type { PageSlice, ReferenceKind, ReferenceNames, ReferencePreview } from "@aov/community-contracts"
import type { RichTextSettings } from "@aov/ui/lib/entity-rich-text"
import type { WikiMode } from "@aov/ui/lib/running-text-names"
import { wikiSlugLookup, type WikiSlugEntry } from "@aov/ui/lib/wiki-routes"
import { readAllPages } from "./api-client"
import type { WikiPatch, WikiPatchHeroChange } from "./patch-peek"
import { communityRequest, wikiPublicRequest } from "./stream-api"

/** Every query key of references in texts; reads and invalidation both use these. */
export const referenceKeys = {
  names: ["references"] as const,
  people: ["references", "people"] as const,
  preview: (kind: ReferenceKind, id: string) => ["references", "preview", kind, id] as const,
  wiki: (locale: string) => ["references", "wiki", locale] as const,
  modes: (locale: string) => ["references", "modes", locale] as const,
  slugs: ["references", "wiki-slugs"] as const,
  patches: (locale: string) => ["references", "wiki-patches", locale] as const,
  patch: (id: string, locale: string) => ["references", "wiki-patch", id, locale] as const,
  patchHeroes: (patchId: string, variantId: string, locale: string) =>
    ["references", "wiki-patch-heroes", patchId, variantId, locale] as const,
}

/** Lists change with a publication; an hour-old one still finds its names, so a page never waits for a newer one. */
const LIST = { staleTime: 5 * 60_000, gcTime: 60 * 60_000, retry: 1, refetchOnWindowFocus: false } as const

/** Circuits, organizations, published competitions and their teams. */
export const referenceNamesQuery = queryOptions({
  ...LIST,
  queryKey: referenceKeys.names,
  queryFn: ({ signal }) => communityRequest<ReferenceNames>("/references", { signal }),
  meta: { storedAnswer: "stream-references@1" },
})

/** Players and personnel, three quarters of all names: read only for a text that may name one. */
export const referencePeopleQuery = queryOptions({
  ...LIST,
  queryKey: referenceKeys.people,
  queryFn: ({ signal }) => communityRequest<ReferenceNames>("/references/people", { signal }),
  meta: { storedAnswer: "stream-reference-people@1" },
})

export const referencePreviewQuery = (kind: ReferenceKind, id: string) =>
  queryOptions({
    queryKey: referenceKeys.preview(kind, id),
    queryFn: ({ signal }) =>
      communityRequest<ReferencePreview>(`/references/${kind}/${encodeURIComponent(id)}`, { signal }),
    staleTime: 5 * 60_000,
    retry: 1,
  })

/** The Wiki's own reference catalog, as its pages read it. */
export const wikiCatalogQuery = (locale: string) =>
  queryOptions({
    ...LIST,
    queryKey: referenceKeys.wiki(locale),
    queryFn: async ({ signal }) =>
      (
        await wikiPublicRequest<{ settings: RichTextSettings }>(
          `/reference-catalog?${new URLSearchParams({ region: "VN", locale })}`,
          { signal },
        )
      ).settings.entities,
    meta: { storedAnswer: "stream-wiki-references@1" },
  })

export const wikiModesQuery = (locale: string) =>
  queryOptions({
    ...LIST,
    queryKey: referenceKeys.modes(locale),
    queryFn: async ({ signal }) =>
      (
        await wikiPublicRequest<{ items: WikiMode[] }>(`/game-modes?locale=${encodeURIComponent(locale)}`, {
          signal,
        })
      ).items,
    meta: { storedAnswer: "stream-wiki-modes@1" },
  })

/** The Wiki's slug of every entry in each language, so links to the Wiki name entries as the Wiki does (ADR-039). */
export const wikiSlugsQuery = queryOptions({
  ...LIST,
  queryKey: referenceKeys.slugs,
  queryFn: ({ signal }) => wikiPublicRequest<{ entries: WikiSlugEntry[] }>("/slugs", { signal }),
  select: (answer) => wikiSlugLookup(answer.entries),
  meta: { storedAnswer: "stream-wiki-slugs@1" },
})

/** One patch of the Wiki by its id, as a line of a competition's plan names it. */
export const wikiPatchQuery = (id: string, locale: string) =>
  queryOptions({
    ...LIST,
    queryKey: referenceKeys.patch(id, locale),
    queryFn: ({ signal }) =>
      wikiPublicRequest<WikiPatch>(
        `/patches/${encodeURIComponent(id)}?${new URLSearchParams({ region: "VN", locale })}`,
        {
          signal,
        },
      ),
  })

/** Every patch the Wiki lists for Vietnam, newest first, where a game's patch is found by its variant or code. */
export const wikiPatchesQuery = (locale: string) =>
  queryOptions({
    ...LIST,
    queryKey: referenceKeys.patches(locale),
    queryFn: ({ signal }) =>
      readAllPages<WikiPatch>(
        (path, request) => wikiPublicRequest<PageSlice<WikiPatch>>(path, request),
        `/patches?${new URLSearchParams({ region: "VN", locale })}`,
        { signal, size: 100 },
      ),
    meta: { storedAnswer: "stream-wiki-patches@1" },
  })

/** What one patch changed of each hero, read only when its card opens. */
export const wikiPatchHeroesQuery = (patch: Pick<WikiPatch, "id" | "variantId">, locale: string) =>
  queryOptions({
    ...LIST,
    queryKey: referenceKeys.patchHeroes(patch.id, patch.variantId, locale),
    queryFn: ({ signal }) =>
      readAllPages<WikiPatchHeroChange>(
        (path, request) => wikiPublicRequest<PageSlice<WikiPatchHeroChange>>(path, request),
        `/patches/${encodeURIComponent(patch.id)}/changes?${new URLSearchParams({
          region: "VN",
          locale,
          domain: "HERO",
          patchVariantId: patch.variantId,
        })}`,
        { signal, size: 100 },
      ),
  })
