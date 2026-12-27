/**
 * How a build looks to the people it is sent to: the hero's skin, the name and the note its maker gave it, the version
 * of the game it was made on, and which of its parts the picture of the link shows beside the items. It stands in the
 * query after the build itself. `show=` is in every such link, so it also tells a shared build, which opens as a page to
 * read, from one still being made.
 */
export const LOOK_PARTS = ["set", "slots", "spell", "stats"] as const
export type LookPart = (typeof LOOK_PARTS)[number]

/** The parts whose pieces the picture can name; the items are always in it. */
export const NAMED_PARTS = ["items", ...LOOK_PARTS] as const
export type NamedPart = (typeof NAMED_PARTS)[number]

export interface BuildLook {
  /** The key of a skin; null shows the hero as the hero list does. */
  skin: string | null
  /** The build's own name, in its maker's words. */
  name: string | null
  /** What its maker adds about it, such as how to play it. */
  note: string | null
  /** The day of the version it was made on (`2026-12-10`), which stays while the game goes on. */
  day: string | null
  parts: readonly LookPart[]
  /** The parts whose pieces the picture names; null for the ones its shape usually does (`namedParts`). */
  names: readonly NamedPart[] | null
}

export const WHOLE_LOOK: BuildLook = { skin: null, name: null, note: null, day: null, parts: LOOK_PARTS, names: null }
/** Chat apps show the wide picture too small for names, so it has none unless its maker asks for them. */
const USUAL_NAMES: { wide: readonly NamedPart[]; tall: readonly NamedPart[] } = { wide: [], tall: ["items", "stats"] }

/** The parts a picture of a shape names. */
export const namedParts = (look: Pick<BuildLook, "names">, tall: boolean) =>
  look.names ?? USUAL_NAMES[tall ? "tall" : "wide"]

/** Names as a look keeps them: null where they are the usual ones of the shape, so that one picture has one address. */
export function keptNames(names: readonly NamedPart[], tall: boolean) {
  const usual = namedParts({ names: null }, tall)
  return NAMED_PARTS.every((part) => names.includes(part) === usual.includes(part)) ? null : names
}

/** The most letters a build's name keeps, which one line of its picture has room for. */
export const BUILD_NAME_LENGTH = 40
/** The most letters its note keeps, which two lines of the picture have room for. */
export const BUILD_NOTE_LENGTH = 80
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
/** What `show=` says when the picture shows the items alone. */
const ITEMS_ALONE = "items"
/** What `names=` says when the picture names nothing. */
const NO_NAMES = "none"

/** Words as a link keeps them: one line without control or invisible letters, cut to its length. */
export function oneLine(words: string | null | undefined, most: number) {
  const line = (words ?? "")
    .normalize("NFC")
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\s]+/gu, " ")
    .trim()
  return [...line].slice(0, most).join("").trim() || null
}

/** The look a link keeps; null for a build that is not shown to anyone yet. */
export function readBuildLook(params: URLSearchParams): BuildLook | null {
  const show = params.get("show")
  if (!show) return null
  const named = show.split(",")
  const day = params.get("day")
  const names = params.get("names")?.split(",")
  return {
    skin: params.get("skin") || null,
    name: oneLine(params.get("name"), BUILD_NAME_LENGTH),
    note: oneLine(params.get("note"), BUILD_NOTE_LENGTH),
    day: day && DAY.test(day) ? day : null,
    parts: LOOK_PARTS.filter((part) => named.includes(part)),
    names: names ? NAMED_PARTS.filter((part) => names.includes(part)) : null,
  }
}

/** The look as the query keeps it, in one order, so that one look has one address. */
export function writeBuildLook({ skin, name, note, day, parts, names }: BuildLook): [string, string][] {
  const pairs: [string, string | null][] = [
    ["show", LOOK_PARTS.filter((part) => parts.includes(part)).join(",") || ITEMS_ALONE],
    ["names", names && (NAMED_PARTS.filter((part) => names.includes(part)).join(",") || NO_NAMES)],
    ["skin", skin],
    ["name", oneLine(name, BUILD_NAME_LENGTH)],
    ["note", oneLine(note, BUILD_NOTE_LENGTH)],
    ["day", day],
  ]
  return pairs.filter((pair): pair is [string, string] => !!pair[1])
}

/** The day a version goes by where it stands among other words; the year only where it is not this one. */
export function versionDay(day: string, now: Date = new Date()) {
  const [year, month, date] = day.split("-")
  return `${date}/${month}${year === String(now.getFullYear()) ? "" : `/${year}`}`
}
