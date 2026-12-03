import { useCallback, useSyncExternalStore } from "react"
import { savedReduction } from "./cooldown-reduction"

const REDUCTION_KEY = "aov-wiki:cooldown-reduction:v1"
const listeners = new Set<() => void>()
let current: number | null = null

function read(): number {
  try {
    return savedReduction(JSON.parse(localStorage.getItem(REDUCTION_KEY) ?? "0"))
  } catch {
    return 0
  }
}

function snapshot() {
  current ??= read()
  return current
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // Another tab that changes the reduction changes it here too.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== REDUCTION_KEY) return
    current = read()
    listener()
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

/**
 * The reader's cooldown reduction, one for the whole Wiki and kept in the browser: every cooldown that reads it
 * changes together.
 */
export function useCooldownReduction() {
  const reduction = useSyncExternalStore(subscribe, snapshot, () => 0)
  const change = useCallback((next: number) => {
    current = savedReduction(next)
    try {
      localStorage.setItem(REDUCTION_KEY, JSON.stringify(current))
    } catch {
      /* The reduction still holds on this page when storage is unavailable. */
    }
    for (const listener of listeners) listener()
  }, [])
  return [reduction, change] as const
}
