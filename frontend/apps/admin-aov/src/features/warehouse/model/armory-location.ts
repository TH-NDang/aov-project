/** The shop board, which takes the place of an entry beside the list. */
export const BOARD = "board"

/** The address with some of its parts changed; an empty value takes the part out. */
export function armoryLink(params: URLSearchParams, patch: Record<string, string>) {
  const next = new URLSearchParams(params)
  for (const [key, value] of Object.entries(patch))
    if (value) next.set(key, value)
    else next.delete(key)
  return next
}
