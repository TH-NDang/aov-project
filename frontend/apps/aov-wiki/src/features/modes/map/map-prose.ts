// The game's texts about a place, cut into pieces that can be read at a glance. No React and no DOM.
import type { MapObject } from "@aov/ui/lib/battle-map"

/** One thing a text says, with the name the game gives it when it has one. */
export interface Point {
  label: string | null
  text: string
}

/** A line longer than this is read as its sentences, a point each. A Chinese character says as much as two letters. */
const isLong = (line: string) => line.length > (/\p{Script=Han}/u.test(line) ? 60 : 120)
/** The longest name before a colon; more than that is a sentence with a colon in it. */
const LABEL = 40

/** The points of a text: a line each, a long line its sentences, without the dashes the game writes before them. */
export function pointsOf(body: string | null | undefined): Point[] {
  const lines = (body ?? "").split("\n").map((line) => line.replace(/^\s*[-•]\s*/, "").trim())
  return lines.filter(Boolean).flatMap((line) => {
    // Chinese writes a wide colon and no space after it.
    const colon = line.search(/: |：/)
    const named = colon > 0 && colon <= LABEL && !line.slice(0, colon).includes(". ")
    const label = named ? line.slice(0, colon) : null
    const said = named ? line.slice(colon + (line[colon] === "：" ? 1 : 2)) : line
    if (!isLong(said)) return [{ label, text: said }]
    // A full stop ends a sentence only before a capital, so "2.5" and shortened words stay whole. A Chinese one always
    // does; Thai has none, and its sentences stay on one line.
    const sentences = said.split(/(?<=[.!?])\s+(?=\p{Lu})|(?<=[。！？])(?=.)/u)
    return sentences.map((text, index) => ({ label: index ? null : label, text }))
  })
}

/** A number of the game with its sign, its range and the unit after it. */
const NUMBER = new RegExp(
  // vi-only: the words the game's own texts write around a number, in each language
  "(?:(?:(?:phút|giây)(?: thứ)?|cấp|minute|level|นาทีที่|วินาทีที่|เลเวล)\\s|(?:menit|detik) ke-|第\\s?)?" +
    "[+−-]?\\d+(?:[.,:]\\d+)*(?:\\s?[-–]\\s?\\d+(?:[.,]\\d+)*)?(?:\\s?%|\\s(?:" +
    // vi-only: the same, after the number
    "giây|phút|vàng|lần|đợt|máu|năng lượng|đường|seconds?|minutes?|gold|times|waves?|health|mana" +
    "|detik|menit|kali|gelombang|HP)(?!\\p{L})|\\s?(?:分鐘|秒|次|波|級|วินาที|นาที|ครั้ง|เวฟ|ทอง))?",
  "giu",
)

/** A text in runs, those that carry a number apart, so the eye finds them first. */
export function runsOf(text: string): { text: string; strong: boolean }[] {
  const runs: { text: string; strong: boolean }[] = []
  let from = 0
  for (const found of text.matchAll(NUMBER)) {
    if (found.index > from) runs.push({ text: text.slice(from, found.index), strong: false })
    runs.push({ text: found[0], strong: true })
    from = found.index + found[0].length
  }
  if (from < text.length) runs.push({ text: text.slice(from), strong: false })
  return runs
}

/** How many points the first part of a card shows before the reader asks for the rest. */
export const FIRST = 3
/** A part no longer than this is read faster than its fold is opened. */
const SHORT = 110

/** Whether a part waits folded under its title: any but the first one, unless it is short. */
export const isFolded = (points: readonly Point[], index: number) =>
  index > 0 && points.reduce((sum, { label, text }) => sum + (label?.length ?? 0) + text.length, 0) > SHORT

/** A line of what the match brings at a time, with the thing on the map it speaks of when it names one. */
export interface MomentLine {
  object: MapObject | null
  /** It speaks of the monster while it walks the map, and not of the one in its pit. */
  patrol: boolean
  name: string | null
  said: string
}

/**
 * The texts of a mark of the match, a line each. One that begins with a name and a colon wears that name, and is of the
 * object that bears it; `patrolNames` are those of the monster that walks the map.
 */
export function linesOf(
  objects: readonly MapObject[],
  steps: readonly string[],
  patrolNames: readonly string[] = [],
): MomentLine[] {
  const plain = (name: string) => name.toLocaleLowerCase()
  const named = new Map(objects.map((object) => [plain(object.name), object]))
  const walks = new Set(patrolNames.map(plain))
  const walker = objects.find(({ patrol }) => patrol)
  return steps.flatMap((step) => {
    const [first, ...rest] = pointsOf(step)
    if (!first) return []
    const name = plain(first.label ?? "")
    const patrol = !!walker && walks.has(name)
    const said = [first.text, ...rest.map(({ label, text }) => (label ? `${label}: ${text}` : text))].join(" ")
    return [{ object: (patrol ? walker : named.get(name)) ?? null, patrol, name: first.label, said }]
  })
}
