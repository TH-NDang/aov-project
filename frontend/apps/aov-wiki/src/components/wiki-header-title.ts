import { useEffect, useSyncExternalStore } from "react"

/** A list's name and count that a page lends the compact header once the list's own name has scrolled under it. */
export interface LentHeaderTitle {
  text: string
  count?: string
}

type HeaderTitle = { readonly lent: LentHeaderTitle | null; readonly raised: boolean }

const NONE: HeaderTitle = { lent: null, raised: false }
let current = NONE
const listeners = new Set<() => void>()

function write(next: Partial<HeaderTitle>) {
  const merged = { ...current, ...next }
  if (
    merged.raised === current.raised &&
    merged.lent?.text === current.lent?.text &&
    merged.lent?.count === current.lent?.count
  )
    return
  current = merged
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * Lends the compact header the name of the list a page holds, shown in the header's middle while `raiseHeaderTitle`
 * says the list's own name has scrolled under it. A store outside React, so raising the name redraws the header only,
 * never the page and its list.
 */
export function useLendHeaderTitle(text: string, count?: string) {
  useEffect(() => {
    write({ lent: { text, count } })
  }, [text, count])
  useEffect(() => () => write(NONE), [])
}

/** Whether the list's own name is under the header now, so the header names the list in its place. */
export function raiseHeaderTitle(raised: boolean) {
  write({ raised })
}

/** What the header shows in its middle in place of the page's title: the lent name, and whether it stands raised. */
export function useHeaderTitle() {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => NONE,
  )
}
