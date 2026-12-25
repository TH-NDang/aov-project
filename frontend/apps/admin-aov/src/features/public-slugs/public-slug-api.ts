import { queryOptions } from "@tanstack/react-query"
import type { AddressLocale, WikiSlugKind } from "@aov/ui/lib/wiki-routes"
import { backendRequest } from "@/app/auth/session"

/** One language of an entry's Wiki address (ADR-039): its slug now, and the earlier ones that still lead to it. */
export interface PublicSlugRow {
  locale: AddressLocale
  current: string | null
  retired: { slug: string; retiredAt: string }[]
}

export interface PublicSlugs {
  entries: PublicSlugRow[]
}

/** Where each kind keeps its slugs; a term is named by its reference key, every other kind by its id. */
const OWNERS: Record<WikiSlugKind, string> = {
  hero: "/admin/heroes",
  item: "/admin/items",
  arcana: "/admin/arcana",
  spell: "/admin/spells",
  enchantment: "/admin/enchantments",
  mode: "/admin/game-modes",
  term: "/admin/reference-terms",
}

/** What changing a slug takes: publishing the kind, or for a term what saving the reference settings takes. */
export const SLUG_PERMISSION: Record<WikiSlugKind, string> = {
  hero: "hero:publish",
  item: "item:publish",
  arcana: "arcana:publish",
  spell: "spell:publish",
  enchantment: "enchantment:publish",
  mode: "gamemode:publish",
  term: "hero:write",
}

/** Every query key of public slugs; reads and invalidation both use these. */
export const publicSlugKeys = {
  all: ["public-slugs"] as const,
  of: (kind: WikiSlugKind, id: string) => ["public-slugs", kind, id] as const,
}

const slugsPath = (kind: WikiSlugKind, id: string) => `${OWNERS[kind]}/${encodeURIComponent(id)}/slugs`

export const publicSlugApi = {
  read: (kind: WikiSlugKind, id: string, signal?: AbortSignal) =>
    backendRequest<PublicSlugs>(slugsPath(kind, id), { signal }),
  set: (kind: WikiSlugKind, id: string, locale: AddressLocale, slug: string) =>
    backendRequest<PublicSlugs>(`${slugsPath(kind, id)}/${locale}`, {
      method: "PUT",
      body: JSON.stringify({ slug }),
    }),
}

/** A publication can give an entry its first slugs, so the panel reads them again each time it opens. */
export const publicSlugsQuery = (kind: WikiSlugKind, id: string) =>
  queryOptions({
    queryKey: publicSlugKeys.of(kind, id),
    queryFn: ({ signal }) => publicSlugApi.read(kind, id, signal),
    refetchOnMount: "always",
  })
