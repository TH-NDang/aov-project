import { backendRequest } from "@/app/auth/session"
import type { Request } from "@/lib/api/publishing-api"

/** A hero on a trait's board (ADR-040): the place readers see and what the kit says. */
export interface TraitOrderHero {
  id: string
  code: string
  /** The place in the editor's order, 1 the strongest; null until the hero is placed. */
  rank: number | null
  /** The skills that give the trait, in the order the trait names them. */
  skills: TraitOrderSkill[]
  /** The longest control the detail line names, in seconds. */
  control: number | null
  /** The shortest level 1 cooldown of the active skills that give the trait, in seconds. */
  cooldown: number | null
}

/** A skill that gives a trait, so an editor sees which one without opening the hero. */
export interface TraitOrderSkill {
  key: string
  /** Where it sits in the kit as the game numbers it, 0 the passive; null when unknown. */
  slot: number | null
  passive: boolean
  /** Its name in Vietnamese, or in its first language. */
  name: string | null
}

export interface TraitOrderBoard {
  region: string
  /** Each trait lists the placed heroes in order, then the others as their kits suggest. */
  traits: { code: string; revision: string; heroes: TraitOrderHero[] }[]
}

export const traitOrderKeys = {
  all: ["trait-order"] as const,
  board: (region: string) => ["trait-order", "board", region] as const,
}

export function createTraitOrderApi(request: Request = backendRequest) {
  return {
    board: (region: string, signal?: AbortSignal) =>
      request<TraitOrderBoard>(`/admin/hero-trait-orders?region=${encodeURIComponent(region)}`, { signal }),
    /** Replaces the order of a trait; `revision` is the one read, so an order saved meanwhile is refused. */
    set: (code: string, heroes: string[], revision: string) =>
      request<void>(`/admin/hero-trait-orders/${code}`, {
        method: "PUT",
        body: JSON.stringify({ heroes, revision }),
      }),
  }
}

export const traitOrderApi = createTraitOrderApi()
