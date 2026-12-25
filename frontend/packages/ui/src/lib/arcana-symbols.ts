import { localeText } from "@aov/ui/lib/locale-text"
import { itemStatDefinitionByCode } from "@aov/ui/lib/item-description"
import type { ArcanaContent } from "./warehouse-content"

/**
 * The symbol at the heart of an arcana's picture. The game gives the thirty kinds of arcana only ten pictures: the kinds
 * of one symbol share it and differ only in the pattern around it, and the three tiers of a kind differ only in the
 * numeral. So arcana that look alike sit together when a list follows the symbol. The game does not name the symbols:
 * these keys only tell them apart in code, and a screen names a group by the stats its arcana share
 * (`arcanaSymbolLabel`), never by a shape.
 */
export type ArcanaSymbol = "crown" | "sigil" | "feather" | "sword" | "drop" | "heart" | "bolt"

type ArcanaColor = ArcanaContent["color"]

/** The symbols of each color, in the game's own order of its arcana kinds. */
export const ARCANA_SYMBOLS: Record<ArcanaColor, readonly ArcanaSymbol[]> = {
  RED: ["crown", "sigil", "feather", "sword"],
  PURPLE: ["drop", "heart", "bolt"],
  GREEN: ["sigil", "feather", "sword"],
}

/** The stats every arcana of a group has one of, in the shared stat codes: what the group's heading names. */
const SYMBOL_STATS: Record<ArcanaColor, Partial<Record<ArcanaSymbol, readonly string[]>>> = {
  RED: {
    crown: ["critical-chance"],
    sigil: ["magic-attack"],
    feather: ["attack-speed"],
    sword: ["physical-attack"],
  },
  PURPLE: {
    drop: ["physical-lifesteal", "magic-lifesteal"],
    heart: ["max-health"],
    bolt: ["movement-speed"],
  },
  GREEN: {
    sigil: ["magic-defense", "magic-penetration"],
    feather: ["cooldown-reduction"],
    sword: ["armor", "armor-penetration"],
  },
}

const isColor = (color: string | null | undefined): color is ArcanaColor =>
  color === "RED" || color === "PURPLE" || color === "GREEN"

/**
 * A stat key as the catalog stores it, also from older records written with the stat's camel case key, such as
 * `armorPierce` for `armor-penetration`.
 */
const statCode = (key: string) =>
  itemStatDefinitionByCode(key)?.code ??
  key
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .replace(/[\s_]+/g, "-")
    .toLowerCase()

/**
 * Which symbol the picture of an arcana of this color and these stats carries, the way the game hands the pictures out:
 * in red the attack it gives, in purple whether it heals by hitting or adds health, in green whether it cuts cooldowns
 * or adds armor. The stats decide rather than the picture, since a stored picture can be the wrong one. Null for a
 * color the game does not have.
 */
export function arcanaSymbolOf(color: string | null | undefined, statKeys: readonly string[]): ArcanaSymbol | null {
  if (!isColor(color)) return null
  const stats = new Set(statKeys.map(statCode))
  const has = (...codes: string[]) => codes.some((code) => stats.has(code))
  switch (color) {
    case "RED":
      if (has("magic-attack")) return "sigil"
      if (has("physical-attack")) return "sword"
      if (has("attack-speed")) return "feather"
      return "crown"
    case "PURPLE":
      if (has("physical-lifesteal", "magic-lifesteal")) return "drop"
      if (has("max-health")) return "heart"
      return "bolt"
    case "GREEN":
      if (has("cooldown-reduction")) return "feather"
      if (has("armor", "armor-penetration")) return "sword"
      return "sigil"
  }
}

/** The symbol of an arcana of the catalog. */
export function arcanaSymbol(content: Pick<ArcanaContent, "color" | "stats">): ArcanaSymbol {
  return arcanaSymbolOf(
    content.color,
    content.stats.map((stat) => stat.key),
  )!
}

/** Where a symbol stands among its color's symbols; a symbol the color does not use goes last. */
export function arcanaSymbolOrder(color: ArcanaColor, symbol: ArcanaSymbol) {
  const order = ARCANA_SYMBOLS[color].indexOf(symbol)
  return order < 0 ? ARCANA_SYMBOLS[color].length : order
}

/**
 * Where an arcana stands within its color when arcana that look alike go together: its symbol's place in the game's
 * order. Arcana whose stats are not known go after the others.
 */
export function arcanaSymbolRank(color: string | null | undefined, statKeys: readonly string[] | null | undefined) {
  if (!isColor(color) || !statKeys?.length) return Math.max(...Object.values(ARCANA_SYMBOLS).map((all) => all.length))
  return arcanaSymbolOrder(color, arcanaSymbolOf(color, statKeys)!)
}

/**
 * A group of one color by the stats its arcana share, in the shared stat names of the reader's language, such as
 * "Life Steal / Magic Life Steal" in English. The symbol itself has no name in the game.
 */
export function arcanaSymbolLabel(color: ArcanaColor, symbol: ArcanaSymbol, locale: string) {
  return (SYMBOL_STATS[color][symbol] ?? [])
    .map((code) => itemStatDefinitionByCode(code))
    .map((stat) => (stat ? localeText(locale)(stat.vi, stat.en) : ""))
    .filter(Boolean)
    .join(" / ")
}

/**
 * Arcana of one color in groups that look alike, in the game's order of the symbols, each keeping the order it was
 * given. Arcana whose stats are not known close the list in a group of no symbol.
 */
export function arcanaSymbolGroups<T>(
  color: ArcanaColor,
  entries: readonly T[],
  statKeys: (entry: T) => readonly string[] | null | undefined,
) {
  const groups: { symbol: ArcanaSymbol | null; entries: T[] }[] = []
  for (const entry of entries) {
    const keys = statKeys(entry)
    const symbol = keys?.length ? arcanaSymbolOf(color, keys) : null
    const group = groups.find((candidate) => candidate.symbol === symbol)
    if (group) group.entries.push(entry)
    else groups.push({ symbol, entries: [entry] })
  }
  const place = (symbol: ArcanaSymbol | null) => (symbol ? arcanaSymbolOrder(color, symbol) : Infinity)
  return groups.sort((a, b) => place(a.symbol) - place(b.symbol))
}
