import { queryOptions } from "@tanstack/react-query"
import type { HeroMedia } from "../../lib/hero-api"
import { wikiGet } from "../../lib/wiki-api"

/** Every query key of the glossary's clips; reads and invalidation both use these. */
export const termClipKeys = {
  all: ["wiki", "term-clips"] as const,
}

/** What one of a clip's pictures shows: the case, the hero or items it was filmed with, and the figure read from it. */
export interface TermClipSide {
  title: string
  detail?: string | null
  value: string
  unit?: string | null
}

/** A short silent clip from the game that shows what a term means (ADR-070). */
export interface TermClip {
  referenceKey: string
  video: HeroMedia
  /** A frame of the clip with its result in view, shown while the clip does not play. */
  still: HeroMedia
  /** How fast the clip runs against the game: 1 as filmed, 4 four times faster, 0.6 slowed down. */
  speed: number
  captions: { locale: string; sides: TermClipSide[] }[]
}

export const termClipsQuery = () =>
  queryOptions({
    queryKey: termClipKeys.all,
    queryFn: async ({ signal }) => (await wikiGet<{ items: TermClip[] }>("/term-clips", signal)).items,
    staleTime: 5 * 60_000,
    retry: 1,
  })
