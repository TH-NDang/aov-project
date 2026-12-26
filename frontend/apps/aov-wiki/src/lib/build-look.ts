/**
 * How a build looks to the people it is sent to: the hero's skin, the name its maker gave it, and which of its parts
 * the picture of the link shows beside the items. It stands in the query after the build itself. `show=` is in every
 * such link, so it also tells a shared build, which opens as a page to read, from one still being made.
 */
export const LOOK_PARTS = ["set", "slots", "spell", "stats"] as const
export type LookPart = (typeof LOOK_PARTS)[number]

export interface BuildLook {
  /** The key of a skin; null shows the hero as the hero list does. */
  skin: string | null
  /** The build's own name, in its maker's words. */
  name: string | null
  parts: readonly LookPart[]
}

export const WHOLE_LOOK: BuildLook = { skin: null, name: null, parts: LOOK_PARTS }

/** The most letters a build's name keeps, which one line of its picture has room for. */
export const BUILD_NAME_LENGTH = 40
/** What `show=` says when the picture shows the items alone. */
const ITEMS_ALONE = "items"

/** A name as a link keeps it: one line without control or invisible letters, cut to its length. */
export function buildName(words: string | null | undefined) {
  const line = (words ?? "")
    .normalize("NFC")
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\s]+/gu, " ")
    .trim()
  return [...line].slice(0, BUILD_NAME_LENGTH).join("").trim() || null
}

/** The look a link keeps; null for a build that is not shown to anyone yet. */
export function readBuildLook(params: URLSearchParams): BuildLook | null {
  const show = params.get("show")
  if (!show) return null
  const named = show.split(",")
  return {
    skin: params.get("skin") || null,
    name: buildName(params.get("name")),
    parts: LOOK_PARTS.filter((part) => named.includes(part)),
  }
}

/** The look as the query keeps it, in one order, so that one look has one address. */
export function writeBuildLook({ skin, name, parts }: BuildLook): [string, string][] {
  const pairs: [string, string | null][] = [
    ["show", LOOK_PARTS.filter((part) => parts.includes(part)).join(",") || ITEMS_ALONE],
    ["skin", skin],
    ["name", buildName(name)],
  ]
  return pairs.filter((pair): pair is [string, string] => !!pair[1])
}
