/**
 * How the picture of a player's build is made up: which parts it shows besides the items held at the end, which of them
 * carry their names, and the skin the hero wears on it. It is part of the link, so the preview that arrives is the one
 * chosen in the share sheet. A link that says nothing of it has the usual picture.
 */
export const LOOK_PARTS = ["spell", "emblems", "arcana", "order"] as const
export type LookPart = (typeof LOOK_PARTS)[number]
export const NAMED_PARTS = ["items", "spell", "emblems", "arcana"] as const
export type NamedPart = (typeof NAMED_PARTS)[number]

export type PlayerLook = {
  /** The key of a skin of the hero; null for the hero's own artwork. */
  skin: string | null
  parts: readonly LookPart[]
  names: readonly NamedPart[]
}

/** The preview of a link: a chat app shows it about 300 pixels wide, so it has few parts and no small words. */
export const USUAL_LOOK: PlayerLook = { skin: null, parts: ["spell", "emblems"], names: [] }
/** What the upright picture starts with: it is saved and looked at whole, so it has room for everything. */
export const TALL_LOOK: PlayerLook = { skin: null, parts: LOOK_PARTS, names: ["items", "spell", "emblems"] }

/** The parts of an address a look is written in. */
export const LOOK_KEYS = ["skin", "show", "names"] as const
/** What `show=` says for the items alone. */
const ITEMS_ALONE = "items"

const listed = <P extends string>(known: readonly P[], chosen: readonly string[]) =>
  known.filter((part) => chosen.includes(part))

/** Writes what of a look is not as usual. */
export function writeLook(query: URLSearchParams, { skin, parts, names }: PlayerLook) {
  const show = listed(LOOK_PARTS, parts).join(",")
  if (skin) query.set("skin", skin)
  if (show !== USUAL_LOOK.parts.join(",")) query.set("show", show || ITEMS_ALONE)
  if (names.length) query.set("names", listed(NAMED_PARTS, names).join(","))
}

/** Reads what `writeLook` wrote; undefined for the usual look. */
export function readLook(query: URLSearchParams): PlayerLook | undefined {
  const skin = query.get("skin") ?? ""
  const show = query.get("show")
  const look: PlayerLook = {
    skin: /^[\w-]{1,120}$/.test(skin) ? skin : null,
    parts: show === null ? USUAL_LOOK.parts : listed(LOOK_PARTS, show.split(",")),
    names: listed(NAMED_PARTS, (query.get("names") ?? "").split(",")),
  }
  const written = new URLSearchParams()
  writeLook(written, look)
  return written.toString() ? look : undefined
}
