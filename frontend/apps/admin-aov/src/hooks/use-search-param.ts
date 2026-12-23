import { useCallback } from "react"
import { useSearchParams } from "react-router"

/**
 * String state stored in the URL query (`?key=value`), so filters survive reloads and can be
 * linked to. Empty values remove the key. Updates replace the history entry.
 */
export function useSearchParam(key: string, fallback = ""): [string, (value: string | null) => void] {
  const [params, setParams] = useSearchParams()
  const value = params.get(key) ?? fallback
  const setValue = useCallback(
    (next: string | null) => {
      setParams(
        (current) => {
          const updated = new URLSearchParams(current)
          if (next === null || next === "" || next === fallback) updated.delete(key)
          else updated.set(key, next)
          return updated
        },
        { replace: true },
      )
    },
    [key, fallback, setParams],
  )
  return [value, setValue]
}

/** Sets several of them in one step; an empty value removes its key. */
export function useSearchPatch() {
  const [, setParams] = useSearchParams()
  return useCallback(
    (patch: Record<string, string>) =>
      setParams(
        (current) => {
          const updated = new URLSearchParams(current)
          for (const [key, value] of Object.entries(patch))
            if (value) updated.set(key, value)
            else updated.delete(key)
          return updated
        },
        { replace: true },
      ),
    [setParams],
  )
}
