/** What an item gives, as its text writes it: "+150" and the name of the stat in the reader's language. */
export interface ItemStatLine {
  amount: string
  stat: string
}

const STAT_LINE = /^(\+\s*\d[\d.,]*\s*%?)\s*(\S.*)$/

/**
 * The stats an item's text opens with, one a line, apart from its effects, a line each. Cards that only hold the text of an
 * item tell its stats by it; pages that read the whole item use `item-description`.
 */
export function splitStatLines(description: string): { stats: ItemStatLine[]; effects: string[] } {
  const lines = description.split(/\r?\n/)
  const stats: ItemStatLine[] = []
  let at = 0
  for (; at < lines.length; at++) {
    const line = lines[at]!.trim()
    if (!line) continue
    const match = STAT_LINE.exec(line)
    if (!match) break
    stats.push({ amount: match[1]!.replace(/\s+/g, ""), stat: match[2]! })
  }
  return { stats, effects: lines.slice(at).flatMap((line) => line.trim() || []) }
}
