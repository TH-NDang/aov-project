import { useMemo } from "react"
import { useVideoSubjects } from "@/features/videos/use-video-actions"
import { pickable, usePublicHeroes, type PublicHero } from "@/lib/public-heroes"
import { skinHeroes } from "./skin-heroes"

const NO_HEROES: PublicHero[] = []
const byName = (heroes: PublicHero[]) => [...heroes].sort((a, b) => a.name.localeCompare(b.name, "vi"))

/** The heroes a video can be tagged with, and those its title points to by the name of a skin. */
export function useLibraryHeroes() {
  const all = usePublicHeroes(byName).data ?? NO_HEROES
  const subjects = useVideoSubjects().data
  return useMemo(() => {
    // Tags name any hero, the one holding forms included; a hero with forms is tagged as one of its forms (ADR-024).
    const byId = new Map(all.map((hero) => [hero.id, hero]))
    const read = skinHeroes(subjects ?? [])
    const suggested = new Map<string, string[]>()
    return {
      byId,
      pickable: pickable(all),
      suggest: (title: string) => {
        const known = suggested.get(title) ?? read(title).filter((id) => byId.has(id))
        suggested.set(title, known)
        return known
      },
    }
  }, [all, subjects])
}

export type LibraryHeroes = ReturnType<typeof useLibraryHeroes>
