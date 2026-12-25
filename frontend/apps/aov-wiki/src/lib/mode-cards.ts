import { queryOptions } from "@tanstack/react-query"
import { wikiGet } from "./wiki-api"

/**
 * The list of game modes, as the Modes section and the Wiki's search both read it. The rest of a mode (its page, its
 * guide, its map) belongs to the Modes section. The answers also carry whether a mode is open, which the Wiki does not
 * show, so it is not declared here.
 */

export interface ModeCredit {
  type: string
  label: string
  url?: string | null
  ownerName?: string | null
  contactUrl?: string | null
  observedAt?: string | null
}

export interface ModeImage {
  assetId: string
  versionId: string
  url: string
  width: number
  height: number
  credits: ModeCredit[]
  focalPoint?: { x: number; y: number } | null
}

export interface ModeDuration {
  minMinutes?: number | null
  maxMinutes?: number | null
}

export interface ModeCard {
  code: string
  /** The language the card is written in: the reader's, else one it falls back to. */
  contentLocale: string
  name: string
  group: "PVP" | "ENTERTAINMENT"
  order?: number | null
  summary?: string | null
  playersLabel?: string | null
  duration?: ModeDuration | null
  guideKind: "NONE" | "AUTO_CHESS"
  hasGuide: boolean
  hasMap?: boolean
  art?: ModeImage | null
  publishedAt: string
}

/** The start of the list's keys, one a language; every other key of a mode lives beside it in the Modes section. */
export const MODE_CARDS_KEY = ["wiki", "game-modes"] as const

export const modeCardsQuery = (locale: string) =>
  queryOptions({
    queryKey: [...MODE_CARDS_KEY, locale],
    queryFn: ({ signal }) => wikiGet<{ items: ModeCard[] }>(`/game-modes?locale=${encodeURIComponent(locale)}`, signal),
    staleTime: 60_000,
  })
