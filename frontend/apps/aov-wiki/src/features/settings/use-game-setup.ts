import { useCallback, useMemo, useState } from "react"
import { useSearchParams } from "react-router"
import {
  decodeSetup,
  EMPTY_SETUP,
  encodeSetup,
  sameSetup,
  SETUP_PARAM,
  withPick,
  type Setup,
} from "../../lib/game-settings/settings-setup"

/** Where the reader's own setup is kept, as its code. */
const STORAGE_KEY = "wiki-game-settings"

function readStored(): Setup {
  try {
    return decodeSetup(window.localStorage.getItem(STORAGE_KEY) ?? "") ?? EMPTY_SETUP
  } catch {
    return EMPTY_SETUP
  }
}

/**
 * The setup the settings page shows. The reader's own setup is kept in this browser. A link with `?setup=` shows the
 * setup it carries instead, unless it is the reader's own: picks then change the link's setup, so a reader can adjust
 * one before passing it on, until they make it theirs or go back to their own.
 */
export function useGameSetup() {
  const [params, setParams] = useSearchParams()
  const [mine, setMine] = useState<Setup>(readStored)
  const code = params.get(SETUP_PARAM)
  const linked = useMemo(() => (code ? decodeSetup(code) : null), [code])
  const shared = linked && !sameSetup(linked, mine) ? linked : null

  const writeLinked = useCallback(
    (next: Setup | null) =>
      setParams(
        (current) => {
          const params = new URLSearchParams(current)
          if (next) params.set(SETUP_PARAM, encodeSetup(next))
          else params.delete(SETUP_PARAM)
          return params
        },
        { replace: true, preventScrollReset: true },
      ),
    [setParams],
  )

  const saveMine = useCallback((next: Setup) => {
    setMine(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, encodeSetup(next))
    } catch {
      // A browser that keeps nothing still shows the picks until the page closes.
    }
  }, [])

  /** Picks a value, or clears the setting with null. */
  const pick = useCallback(
    (n: number, value: number | null) => {
      if (shared) return writeLinked(withPick(shared, n, value))
      saveMine(withPick(mine, n, value))
      // A link to the reader's own setup would otherwise show the old one as shared once theirs changes.
      if (linked) writeLinked(null)
    },
    [shared, linked, mine, saveMine, writeLinked],
  )

  return {
    /** The setup on the page. */
    setup: shared ?? mine,
    mine,
    /** The setup a link carries, when it is not the reader's own. */
    shared,
    pick,
    /** Makes the shared setup the reader's own. */
    adopt: useCallback(() => {
      if (shared) saveMine(shared)
      writeLinked(null)
    }, [shared, saveMine, writeLinked]),
    /** Goes back to the reader's own setup. */
    leave: useCallback(() => writeLinked(null), [writeLinked]),
    /** Shows a pasted setup as a shared one; false when it is the reader's own. */
    open: useCallback(
      (next: Setup) => {
        const own = sameSetup(next, mine)
        writeLinked(own ? null : next)
        return !own
      },
      [mine, writeLinked],
    ),
    clearMine: useCallback(() => saveMine(EMPTY_SETUP), [saveMine]),
  }
}

export type GameSetup = ReturnType<typeof useGameSetup>
