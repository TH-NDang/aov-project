import { useMemo, useState } from "react"

/** Where this browser keeps the build warnings waved away, by scope (one build, one recorded player). */
const STORE = "aov-build-fit-kept"

type Kept = Record<string, string[]>

function read(): Kept {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORE) ?? "{}")
    return value && typeof value === "object" ? (value as Kept) : {}
  } catch {
    return {}
  }
}

/**
 * The build warnings (ADR-054) waved away in one scope, such as one build, kept in this browser. A warning's key names
 * the item or arcana it is about, so a warning about another item comes back even in the same scope.
 */
export function useKeptFits(scope: string) {
  const [stored, setStored] = useState(read)
  const kept = useMemo(() => new Set(stored[scope] ?? []), [stored, scope])
  // Read again before each write: other scopes on the page write to the same entry.
  const write = (change: (current: Kept) => Kept) => {
    const next = change(read())
    setStored(next)
    try {
      localStorage.setItem(STORE, JSON.stringify(next))
    } catch {
      // Without storage the warning stays hidden until the page is left.
    }
  }
  return {
    kept,
    keep: (key: string) =>
      write((current) => ({ ...current, [scope]: [...new Set([...(current[scope] ?? []), key])] })),
    showKept: () =>
      write((current) => Object.fromEntries(Object.entries(current).filter(([entry]) => entry !== scope))),
  }
}
