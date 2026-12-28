import { queryOptions } from "@tanstack/react-query"
import type { HeroMedia } from "./hero-api"
import { wikiGet } from "./wiki-api"

/** Every query key of the ability demonstrations; reads and invalidation both use these. */
export const skillDemoKeys = {
  hero: (heroId: string) => ["wiki", "skill-demos", heroId] as const,
}

export interface SkillDemoText {
  locale: string
  text: string
}

/** Something to notice in the picture. Its point is in percent of the frame; without one it is a line at the bottom. */
export interface SkillDemoMoment {
  at: number
  until: number
  x?: number | null
  y?: number | null
  texts: SkillDemoText[]
}

/** One situation a clip shows, such as an enemy standing on the edge of the area. It runs until the next one starts. */
export interface SkillDemoCase {
  at: number
  names: SkillDemoText[]
  moments: SkillDemoMoment[]
  /** Where the picture was slowed down, in seconds of the clip. */
  slow: { from: number; until: number }[]
}

/** A clip filmed in the game that shows one ability in several situations, or a combo of the whole kit. */
export interface SkillDemo {
  /** Names the clip within its hero. */
  key: string
  /** The ability it shows; null for a combo. */
  skillKey: string | null
  durationSeconds: number
  video: HeroMedia
  still: HeroMedia
  cases: SkillDemoCase[]
}

export const skillDemosQuery = (heroId: string) =>
  queryOptions({
    queryKey: skillDemoKeys.hero(heroId),
    queryFn: async ({ signal }) =>
      (await wikiGet<{ items: SkillDemo[] }>(`/heroes/${heroId}/skill-demos`, signal)).items,
    staleTime: 5 * 60_000,
    retry: false,
  })
