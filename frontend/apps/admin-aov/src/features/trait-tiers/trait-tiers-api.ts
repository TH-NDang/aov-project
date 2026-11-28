import { backendRequest } from "@/app/auth/session"
import type { Request } from "@/lib/api/publishing-api"

/** A hero on a trait's board (ADR-039): the tier an editor gave, what the kit suggests and what the kit says. */
export interface TraitTierHero {
  id: string
  code: string
  /** 1 to 5; null until an editor gives one. */
  tier: number | null
  suggestedTier: number
  /** The place readers see; null without a tier. */
  rank: number | null
  skills: number
  passive: boolean
  /** The longest control the detail line names, in seconds. */
  control: number | null
  /** The shortest level 1 cooldown of the active skills that give the trait, in seconds. */
  cooldown: number | null
}

export interface TraitTierBoard {
  region: string
  traits: { code: string; heroes: TraitTierHero[] }[]
}

export interface TierChange {
  heroId: string
  tier: number | null
  previousTier: number | null
}

export const traitTierKeys = {
  all: ["trait-tiers"] as const,
  board: (region: string) => ["trait-tiers", "board", region] as const,
}

export function createTraitTierApi(request: Request = backendRequest) {
  return {
    board: (region: string, signal?: AbortSignal) =>
      request<TraitTierBoard>(`/admin/hero-trait-tiers?region=${encodeURIComponent(region)}`, { signal }),
    set: (code: string, changes: TierChange[]) =>
      request<void>(`/admin/hero-trait-tiers/${code}`, { method: "PUT", body: JSON.stringify({ changes }) }),
  }
}

export const traitTierApi = createTraitTierApi()
