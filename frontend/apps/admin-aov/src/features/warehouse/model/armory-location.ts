import type { ArmoryRow, ArmoryScope } from "./armory-list"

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

/**
 * The address of a row of the list. It names the later patch where the row stands for that version of the entry, so
 * the entry opens as it was listed.
 */
export const rowLink = (
  params: URLSearchParams,
  row: ArmoryRow,
  { scope, coming }: { scope: ArmoryScope; coming?: { id: string } },
) =>
  armoryLink(params, {
    item: row.entry.id,
    view: "",
    patch: (scope === "coming" || row.ahead) && coming ? coming.id : "",
  })
