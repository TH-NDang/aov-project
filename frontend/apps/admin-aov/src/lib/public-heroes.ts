import { useQuery } from "@tanstack/react-query"
import { backendRequest } from "@/app/auth/session"
import type { Position, Role } from "@/lib/hero-types"

/** A hero as the public Wiki lists it: its code, its name and the face shown next to it. */
export interface PublicHero {
  id: string
  code: string
  name: string
  head?: string
  /** For a form of a hero with forms (ADR-024), the hero holding it. */
  holderId?: string
  /** Codes it had before a rename (flowborn-ad before V111), which captures and saved guides may still carry. */
  formerCodes?: string[]
  /**
   * The hero holding forms, kept to name what is already tagged with it: it has no face of its own, and pickers offer
   * its forms instead.
   */
  shared?: boolean
  roles?: Role[]
  positions?: Position[]
}

type ListedHero = {
  id: string
  code: string
  name: string
  head?: { currentVersion?: { url?: string } | null } | null
  formerCodes?: string[] | null
  roles?: Role[] | null
  positions?: Position[] | null
}

type HeroList = {
  page: {
    items: (ListedHero & { forms?: ListedHero[] | null })[]
    page: number
    size: number
    totalElements: number
  }
}

/** One listed hero as the screens use it: a hero with forms as each of its forms, then itself without a face. */
function publicHeroes(hero: HeroList["page"]["items"][number]): PublicHero[] {
  const own = (entry: ListedHero, holderId?: string): PublicHero => ({
    id: entry.id,
    code: entry.code,
    name: entry.name,
    head: entry.head?.currentVersion?.url,
    ...(holderId ? { holderId } : {}),
    ...(entry.formerCodes?.length ? { formerCodes: entry.formerCodes } : {}),
    ...(entry.roles?.length ? { roles: entry.roles } : {}),
    ...(entry.positions?.length ? { positions: entry.positions } : {}),
  })
  const forms = hero.forms ?? []
  if (!forms.length) return [own(hero)]
  return [...forms.map((form) => own(form, hero.id)), { id: hero.id, code: hero.code, name: hero.name, shared: true }]
}

/** The heroes a picker offers: every hero and form that is played, never a hero holding forms. */
export const pickable = <T extends Pick<PublicHero, "shared">>(heroes: readonly T[]) =>
  heroes.filter((hero) => !hero.shared)

export const publicHeroKeys = { all: ["public-heroes"] as const }

const PAGE_SIZE = 100

/** Reads every page of the public hero list; an empty page ends it whatever the total says. */
export async function loadPublicHeroes(signal?: AbortSignal): Promise<PublicHero[]> {
  const heroes: PublicHero[] = []
  for (let page = 0; ; page++) {
    const { page: slice } = await backendRequest<HeroList>(`/heroes?page=${page}&size=${PAGE_SIZE}`, { signal })
    heroes.push(...slice.items.flatMap(publicHeroes))
    if (!slice.items.length || (page + 1) * slice.size >= slice.totalElements) return heroes
  }
}

/**
 * Every published hero, read once and shared by every screen that names or shows heroes (builds, rankings, the
 * community directory, the auto-chess guide). `select` shapes the list for one screen without a second request.
 */
export function usePublicHeroes<T = PublicHero[]>(select?: (heroes: PublicHero[]) => T, enabled = true) {
  return useQuery({
    queryKey: publicHeroKeys.all,
    queryFn: ({ signal }) => loadPublicHeroes(signal),
    staleTime: 300_000,
    select,
    enabled,
  })
}

/** Names of the heroes by code, also by a code they had before. */
export const namesByCode = (heroes: PublicHero[]) =>
  new Map(heroes.flatMap((hero) => [hero.code, ...(hero.formerCodes ?? [])].map((code) => [code, hero.name] as const)))

/** Faces of the heroes by code, also by a code they had before; a hero without one falls back to its initial. */
export const headsByCode = (heroes: PublicHero[]) =>
  new Map(
    heroes.flatMap((hero) =>
      hero.head ? [hero.code, ...(hero.formerCodes ?? [])].map((code) => [code, hero.head!] as const) : [],
    ),
  )
