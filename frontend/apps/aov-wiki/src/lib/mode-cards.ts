import { queryOptions } from "@tanstack/react-query"
import { wikiGet } from "./wiki-api"

/**
 * The list of game modes, as the Modes section and the Wiki's search both read it. The rest of a mode (its page, its
 * guide, its map) belongs to the Modes section.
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

export interface ModeAvailability {
  status: "ALWAYS_OPEN" | "LIMITED" | "SPECIAL" | "CLOSED" | "LOCKED" | "UNKNOWN"
  gameLabel?: string | null
  startsOn?: string | null
  endsOn?: string | null
  observedOn?: string | null
  note?: string | null
}

export interface ModeDuration {
  minMinutes?: number | null
  maxMinutes?: number | null
}

export interface ModeCard {
  code: string
  name: string
  group: "PVP" | "ENTERTAINMENT"
  order?: number | null
  summary?: string | null
  playersLabel?: string | null
  duration?: ModeDuration | null
  availability?: ModeAvailability | null
  guideKind: "NONE" | "AUTO_CHESS"
  hasGuide: boolean
  hasMap?: boolean
  art?: ModeImage | null
  publishedAt: string
}

/** The key of the list; every other key of a mode lives beside it in the Modes section. */
export const MODE_CARDS_KEY = ["wiki", "game-modes"] as const

export const modeCardsQuery = () =>
  queryOptions({
    queryKey: MODE_CARDS_KEY,
    queryFn: ({ signal }) => wikiGet<{ items: ModeCard[] }>("/game-modes", signal),
    staleTime: 60_000,
  })
