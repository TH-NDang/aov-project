/**
 * The address of a place in a patch's notes (ADR-087): the patch's own page with one name in its query, such as
 * `/updates/2026-11-17?hero=dyadia` for a hero's changes or `?part=item` for all the items. The page itself always
 * exists, so a name that means nothing any more still opens the patch; and unlike a hash, the query reaches the server,
 * which describes the place in the link's preview.
 */

/** The parts of a patch that hold entries with a name of their own, in the order the page shows them. */
export const PATCH_ENTRY_PARTS = ["hero", "item", "enchantment", "arcana", "spell"] as const
export type PatchEntryPart = (typeof PATCH_ENTRY_PARTS)[number]

/** Every part of a patch's page: the entries it changed, then what it fixed, then its videos. */
export const PATCH_PARTS = [...PATCH_ENTRY_PARTS, "fixes", "video"] as const
export type PatchPart = (typeof PATCH_PARTS)[number]

/** A part of a patch, or with `entry` one entry of it; an entry of the fixes is something the patch fixed. */
export interface PatchPlace {
  part: PatchPart
  entry?: string
}

/** Names a part as a whole. An entry is named by its part instead, and something fixed by FIX_PARAM. */
export const PART_PARAM = "part"
export const FIX_PARAM = "fix"
/** The patch a link to the test server is about, by its code; without it the page shows what is on test today. */
export const TEST_PATCH_PARAM = "patch"

export const PATCH_PLACE_PARAMS: readonly string[] = [PART_PARAM, ...PATCH_ENTRY_PARTS, FIX_PARAM]

export const PATCH_PART_NAMES: Record<PatchPart, readonly [vietnamese: string, english: string]> = {
  hero: ["Tướng", "Heroes"],
  item: ["Trang bị", "Equipment"],
  enchantment: ["Phù hiệu", "Enchantments"],
  arcana: ["Bảng ngọc", "Arcana"],
  spell: ["Phụ trợ", "Talents"],
  fixes: ["Sửa lỗi", "Fixes"],
  video: ["Video", "Videos"],
}

const isPart = (value: string | null): value is PatchPart => PATCH_PARTS.some((part) => part === value)

/** The query that names a place, beside what else the address carries; without a place, the patch as a whole. */
export function placeSearch(place: PatchPlace | null, search = "") {
  const params = new URLSearchParams(search)
  for (const name of PATCH_PLACE_PARAMS) params.delete(name)
  if (place)
    params.set(
      ...((place.entry === undefined
        ? [PART_PARAM, place.part]
        : [place.part === "fixes" ? FIX_PARAM : place.part, place.entry]) as [string, string]),
    )
  return params.size ? `?${params}` : ""
}

/** The place an address's query names, or nothing for the patch as a whole. */
export function readPlace(search: string | URLSearchParams): PatchPlace | undefined {
  const params = new URLSearchParams(search)
  for (const part of PATCH_ENTRY_PARTS) {
    const entry = params.get(part)
    if (entry) return { part, entry }
  }
  const fixed = params.get(FIX_PARAM)
  if (fixed) return { part: "fixes", entry: fixed }
  const part = params.get(PART_PARAM)
  return isPart(part) ? { part } : undefined
}

/** The id of a place's element on the page. */
export const placeId = ({ part, entry }: PatchPlace) =>
  entry === undefined ? `patch-${part}` : `patch-${part === "fixes" ? "fix" : part}-${entry}`

/** The place a hash names: links written before the query named it carried the id of its element. */
export function readPlaceHash(hash: string): PatchPlace | undefined {
  const id = decoded(hash.replace(/^#/, ""))
  if (id === "wiki-patch-videos") return { part: "video" }
  const [, name, entry] = id.match(/^patch-([a-z]+)(?:-(.+))?$/) ?? []
  if (!name) return undefined
  if (entry === undefined) return isPart(name) ? { part: name } : undefined
  if (name === "fix") return { part: "fixes", entry }
  const part = PATCH_ENTRY_PARTS.find((candidate) => candidate === name)
  return part && { part, entry }
}

function decoded(value: string) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/** The internal path of a patch's page, at one place of it when asked; a patch still on test is on the test server's. */
export function patchPath(patch: { code: string; onTest?: boolean }, place: PatchPlace | null = null) {
  const search = placeSearch(place)
  if (!patch.onTest) return `/updates/${encodeURIComponent(patch.code)}${search}`
  const params = new URLSearchParams({ [TEST_PATCH_PARAM]: patch.code })
  return `/updates/test-server?${params}${search.replace("?", "&")}`
}
