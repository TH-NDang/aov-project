import type { SkillTextLine } from "@aov/ui/lib/skill-text"
import { plainLine } from "./ability-states.ts"

/** A text longer than this keeps back its side conditions, all but the first few. */
const LONG = 600
const SHOWN = 400

/** One letter of Chinese says as much as about this many of a language that writes with an alphabet. */
const HAN_WEIGHT = 2.5

/** The colour the game gives to control effects, in every language. */
const CONTROL = /<color=#C36A84>/i
// vi-only: words matched in the game's text, never shown.
const DAMAGE =
  /\d[^\n]*(?:sát thương (?:vật lý|phép|chuẩn)|(?:physical|magic|true) damage|(?:物理|魔法|真實)傷害)|ความเสียหาย(?:กายภาพ|เวท|จริง)[^\n]*\d/i

const wordsOf = (line: SkillTextLine) => `${line.lead ?? ""}${line.text}`
const weight = (line: SkillTextLine) => {
  const words = plainLine(wordsOf(line))
  return words.length + (words.match(/\p{Script=Han}/gu)?.length ?? 0) * (HAN_WEIGHT - 1)
}
const matters = (line: SkillTextLine) =>
  !line.detail || wordsOf(line).includes("<mark>") || CONTROL.test(line.text) || DAMAGE.test(plainLine(line.text))

/**
 * The lines a long text keeps in sight: what the ability does, all damage and control and every word that differs between
 * versions, then the other conditions while they fit. A text of ordinary length keeps all, and so does one that would only
 * hold back a single line.
 */
export function briefLines(lines: readonly SkillTextLine[]): readonly SkillTextLine[] {
  const total = (some: Iterable<SkillTextLine>) => [...some].reduce((sum, line) => sum + weight(line), 0)
  if (total(lines) <= LONG) return lines
  const kept = new Set(lines.filter(matters))
  let room = SHOWN - total(kept)
  for (const line of lines) {
    if (kept.has(line)) continue
    room -= weight(line)
    if (room < 0) break
    kept.add(line)
  }
  return lines.length - kept.size > 1 ? lines.filter((line) => kept.has(line)) : lines
}
