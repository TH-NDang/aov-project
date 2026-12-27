/**
 * What an enchantment adds to the hero's stats at all times. Enchantments are recorded as text alone, so the ones that
 * simply give a stat are listed here by code with the stats their text names, in its order; the amounts are read from
 * the text itself, in whatever language it came, so a patch that changes a number needs nothing here. The other
 * enchantments work at moments, or on something no stat counts, and give nothing.
 */

export interface EnchantmentGift {
  /** The stat's code in the shared stat list. */
  stat: string
  amount: number
  percent: boolean
  /** The amount is a percent of what the build's items give of the stat. */
  ofItems?: boolean
}

interface Named {
  stats: readonly string[]
  ofItems?: boolean
}

/** A list for each amount of the text: one amount may count for two stats. */
const STEADY: Record<string, readonly Named[]> = {
  "cuong-cong": [{ stats: ["physical-attack"] }, { stats: ["magic-attack"] }],
  "co-thu": [{ stats: ["tenacity"] }],
  "xuyen-tam": [{ stats: ["armor-penetration", "magic-penetration"] }],
  "bi-quyet": [{ stats: ["critical-chance"] }, { stats: ["magic-attack"], ofItems: true }],
}

/** An amount, or the amounts at the first and the last level: "12.5%", "10–38". */
const AMOUNT = /(\d+(?:[.,]\d+)?)(?:\s*%?\s*[–~-]\s*(\d+(?:[.,]\d+)?))?\s*(%?)/g
const numberOf = (written: string) => Number(written.replace(",", "."))

/** What the enchantment gives at the last level, nothing when its text does not read as it is listed here. */
export function enchantmentGifts(code: string, text: string | null | undefined): EnchantmentGift[] {
  const named = STEADY[code]
  if (!named || !text) return []
  const amounts = [...text.matchAll(AMOUNT)]
  if (amounts.length !== named.length) return []
  return named.flatMap(({ stats, ofItems }, at) => {
    const [, first, last, percent] = amounts[at]!
    return stats.map((stat) => ({ stat, amount: numberOf(last ?? first!), percent: percent === "%", ofItems }))
  })
}
