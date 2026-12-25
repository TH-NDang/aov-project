import { useSyncExternalStore } from "react"
import type { Besieged } from "@aov/ui/lib/map-march"

/**
 * How much life the towers have on the board, from the walk of the soldiers to the card of one: the walk tells it with
 * every picture, and only who reads that tower hears of it.
 */
export function createLives() {
  let left: ReadonlyMap<string, number> = new Map()
  const listeners = new Set<() => void>()
  return {
    tell(besieged: readonly Besieged[]) {
      if (!besieged.length && !left.size) return
      left = new Map(besieged.map(({ tower, left }) => [tower.ref, Math.round(left * 1000) / 1000]))
      for (const listener of listeners) listener()
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    of: (ref: string) => left.get(ref) ?? 1,
  }
}

export type Lives = ReturnType<typeof createLives>

/** The share of its life a tower or a base has now, from 0 to 1. */
export const useLife = (lives: Lives, ref: string) => useSyncExternalStore(lives.subscribe, () => lives.of(ref))
