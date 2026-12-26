/**
 * Finds what a link into the patch notes names (ADR-087), for the page that opens it and for the service that
 * describes it, so a preview never tells of something else than the page shows. A name can be old: a hero gets a new
 * code, a test build comes out, a note is corrected. So each name is looked for step by step, and what is gone leads to
 * the nearest thing that is still there: the entry, its part, the patch, the list of patches.
 */
import type { WikiLocale, WikiSlugLookup } from "@aov/ui/lib/wiki-routes"
import { PATCH_ENTRY_PARTS, type PatchEntryPart, type PatchPart, type PatchPlace } from "./patch-address.ts"
import type { PublishedChange } from "./published-change-subjects.ts"

/** An entry of a patch's notes with what a link can call it. */
export interface NamedEntry {
  part: PatchEntryPart
  /** The name its own address carries. */
  entry: string
  /** Its ids, and the hero that holds it as a form. */
  names: readonly string[]
}

/** What a patch's page holds. */
export interface PatchPlaces {
  /** The parts the page shows, in its order. */
  parts: readonly PatchPart[]
  entries: readonly NamedEntry[]
  fixes: readonly NamedEntry[]
}

export interface FoundPlace {
  /** The place to open; null for the patch as a whole. */
  place: PatchPlace | null
  /** What the address named, when the patch does not hold it. */
  missing?: PatchPlace
}

/** What else an entry is called: its code, id and former codes, from the slug index. */
export type AlsoCalled = (part: PatchEntryPart, name: string) => readonly string[]

export const alsoCalled =
  (lookup: WikiSlugLookup | undefined, locale: WikiLocale): AlsoCalled =>
  (part, name) => {
    const found = lookup?.find(part, name, locale)
    return found ? [found.code, found.id ?? "", ...(found.aliases ?? [])].filter(Boolean) : []
  }

/** The code of what a change is about. */
export const changedCode = (row: PublishedChange) => row.heroCode ?? row.subject?.code ?? row.code

/** The other names of what a change is about. */
export const changedNames = (row: PublishedChange) =>
  [row.heroId, row.subject?.id, row.spellId, row.holderCode, row.holderId].filter((name) => name !== undefined)

/**
 * Names the entries of one patch as they are listed: by their code, with a number after it for the second time a patch
 * lists the same one, so each entry has an address of its own.
 */
export function entryNamer() {
  const taken = new Set<string>()
  return (part: PatchPart, code: string) => {
    let entry = code
    for (let copy = 2; taken.has(`${part} ${entry}`); copy++) entry = `${code}-${copy}`
    taken.add(`${part} ${entry}`)
    return entry
  }
}

/** A name as it was meant: without the full stop or bracket of the sentence it was copied from, in lower case. */
const tidy = (name: string) =>
  name
    .trim()
    .replace(/[\s.,;:!?)\]}>'"…]+$/u, "")
    .toLowerCase()

const isEntryPart = (part: PatchPart): part is PatchEntryPart => PATCH_ENTRY_PARTS.some((other) => other === part)

export function findPlace(wanted: PatchPlace, page: PatchPlaces, called: AlsoCalled): FoundPlace {
  const { part, entry } = wanted
  const has = (which: PatchPart) => page.parts.includes(which)
  if (entry === undefined) return has(part) ? { place: { part } } : { place: null, missing: wanted }

  const name = tidy(entry)
  // Something fixed does not say what it is, so a former code is looked for among the entries of the page only.
  const names = [name, ...(isEntryPart(part) ? called(part, name) : [])].map((value) => value.toLowerCase())
  const among = (rows: readonly NamedEntry[]) =>
    rows.find((row) => row.entry.toLowerCase() === name) ??
    rows.find((row) => names.includes(row.entry.toLowerCase())) ??
    rows.find((row) => row.names.some((other) => names.includes(other.toLowerCase())))
  const fixed = () => {
    const row = among(part === "fixes" ? page.fixes : page.fixes.filter((candidate) => candidate.part === part))
    return row && { part: "fixes" as const, entry: row.entry }
  }
  const changed = () => {
    const row = among(part === "fixes" ? page.entries : page.entries.filter((candidate) => candidate.part === part))
    return row && { part: row.part, entry: row.entry }
  }
  // What a patch changes and what it fixes can be told apart later, so an entry gone from one list is in the other.
  const found = part === "fixes" ? (fixed() ?? changed()) : (changed() ?? fixed())
  if (found) return { place: found }
  return { place: has(part) ? { part } : null, missing: wanted }
}

/** The patch an address names: by its code or id, also with a stray mark after it or in capitals. */
export function findPatch<T extends { id?: string; code: string }>(name: string, patches: readonly T[]): T | undefined {
  const wanted = tidy(name)
  return (
    patches.find((patch) => patch.code === name || patch.id === name) ??
    patches.find((patch) => patch.code.toLowerCase() === wanted || patch.id?.toLowerCase() === wanted)
  )
}

const DAY = /^(\d{4}-\d{2}-\d{2})/

/** The patch nearest the day an unknown code names; without a day in it, none. */
export function nearestPatch<T extends { code: string }>(
  name: string,
  patches: readonly T[],
  dayOf: (patch: T) => string | null | undefined,
): T | undefined {
  const wanted = Date.parse(tidy(name).match(DAY)?.[1] ?? "")
  if (Number.isNaN(wanted)) return undefined
  const away = (patch: T) => {
    const day = Date.parse((dayOf(patch) ?? patch.code).match(DAY)?.[1] ?? "")
    return Number.isNaN(day) ? Number.POSITIVE_INFINITY : Math.abs(day - wanted)
  }
  const nearest = [...patches].sort((a, b) => away(a) - away(b))[0]
  return nearest && Number.isFinite(away(nearest)) ? nearest : undefined
}
