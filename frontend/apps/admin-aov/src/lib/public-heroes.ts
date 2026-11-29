import { useQuery } from "@tanstack/react-query"
import { backendRequest } from "@/app/auth/session"
import { ROLES, type Role } from "@/lib/hero-types"

/** A hero as the public Wiki lists it: its code, its name and the face shown next to it. */
export interface PublicHero {
  code: string
  name: string
  head?: string
  /** The forms of a hero that holds them, such as Flowborn's, each a hero of its own code (ADR-024). */
  forms?: PublicHeroForm[]
}

/** A form inside a hero's list entry; its face falls back to the holder's. */
export interface PublicHeroForm {
  code: string
  formKey: string
  name: string
  head?: string
  roles: string[]
}

type ListedHead = { currentVersion?: { url?: string } | null } | null

type HeroList = {
  page: {
    items: {
      code: string
      name: string
      head?: ListedHead
      forms?: { code: string; formKey: string; name: string; head?: ListedHead; roles?: string[] }[]
    }[]
    page: number
    size: number
    totalElements: number
  }
}

export const publicHeroKeys = { all: ["public-heroes"] as const }

const PAGE_SIZE = 100

/** Reads every page of the public hero list; an empty page ends it whatever the total says. */
export async function loadPublicHeroes(signal?: AbortSignal): Promise<PublicHero[]> {
  const heroes: PublicHero[] = []
  for (let page = 0; ; page++) {
    const { page: slice } = await backendRequest<HeroList>(`/heroes?page=${page}&size=${PAGE_SIZE}`, { signal })
    heroes.push(
      ...slice.items.map((hero) => {
        const head = hero.head?.currentVersion?.url
        const forms = hero.forms?.map((form) => ({
          code: form.code,
          formKey: form.formKey,
          name: form.name,
          head: form.head?.currentVersion?.url ?? head,
          roles: form.roles ?? [],
        }))
        return { code: hero.code, name: hero.name, head, ...(forms?.length ? { forms } : {}) }
      }),
    )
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

/**
 * Every hero players pick by code: heroes without forms and each form of the others, a form named after its holder
 * and, when the names match, its first role, such as Flowborn with the mage role.
 */
export function playableByCode(heroes: PublicHero[]): Map<string, PublicHero> {
  const result = new Map<string, PublicHero>()
  for (const hero of heroes) {
    result.set(hero.code, hero)
    for (const form of hero.forms ?? []) {
      const role = form.roles[0]
      const tell = (role && ROLES[role as Role]) || form.formKey
      const name = form.name && form.name !== hero.name ? form.name : `${hero.name} (${tell})`
      result.set(form.code, { code: form.code, name, head: form.head })
    }
  }
  return result
}

/** Faces of the heroes by code; a hero without one falls back to its initial. */
export const headsByCode = (heroes: PublicHero[]) =>
  new Map(heroes.flatMap((hero) => (hero.head ? [[hero.code, hero.head] as const] : [])))
