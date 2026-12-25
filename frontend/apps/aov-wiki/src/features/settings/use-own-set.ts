import { useCallback, useEffect, useMemo, useState } from "react"
import { decodeSet, encodeSet, type SettingsSet } from "../../lib/game-settings/settings-set"

const KEY = "aov-wiki-settings-set"

function storedPicks(): ReadonlyMap<string, number> {
  try {
    return decodeSet(window.localStorage.getItem(KEY) ?? "")?.set.picks ?? new Map()
  } catch {
    return new Map()
  }
}

/**
 * The reader's own set, kept in this browser as its code so that it waits for them between visits. It is always of
 * the market the Wiki is read in.
 */
export function useOwnSet(market: string) {
  const [picks, setPicks] = useState(storedPicks)
  const set = useMemo<SettingsSet>(() => ({ market, picks }), [market, picks])
  useEffect(() => {
    try {
      if (picks.size) window.localStorage.setItem(KEY, encodeSet({ market, picks }))
      else window.localStorage.removeItem(KEY)
    } catch {
      // A browser that keeps nothing still lets the reader pick and send; the set is lost when the page closes.
    }
  }, [market, picks])
  const change = useCallback((next: SettingsSet) => setPicks(next.picks), [])
  return [set, change] as const
}
