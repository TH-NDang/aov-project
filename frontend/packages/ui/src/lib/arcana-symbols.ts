import type { ArcanaContent } from "./warehouse-content"

/**
 * The symbol at the heart of an arcana's picture. The game gives the thirty kinds of arcana only ten pictures: the kinds
 * of one symbol share it and differ only in the pattern around it, and the three tiers of a kind differ only in the
 * numeral. So arcana that look alike sit together when the list follows the symbol.
 */
export type ArcanaSymbol = "crown" | "sigil" | "feather" | "sword" | "drop" | "heart" | "bolt"

/** The symbols of each color, in the game's own order of its arcana kinds. */
export const ARCANA_SYMBOLS: Record<ArcanaContent["color"], readonly ArcanaSymbol[]> = {
  RED: ["crown", "sigil", "feather", "sword"],
  PURPLE: ["drop", "heart", "bolt"],
  GREEN: ["sigil", "feather", "sword"],
}

/** A stat key as the catalog stores it, also from older records written in camel case. */
const statCode = (key: string) =>
  key
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .replace(/[\s_]+/g, "-")
    .toLowerCase()

/**
 * Which symbol an arcana's picture carries, read from its stats the way the game hands the pictures out: in red the
 * attack it gives, in purple whether it heals by hitting or adds health, in green whether it cuts cooldowns or adds
 * armor. The stats decide rather than the picture, since a stored picture can be the wrong one.
 */
export function arcanaSymbol(content: Pick<ArcanaContent, "color" | "stats">): ArcanaSymbol {
  const stats = new Set(content.stats.map((stat) => statCode(stat.key)))
  const has = (...codes: string[]) => codes.some((code) => stats.has(code))
  switch (content.color) {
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

/** Where a symbol stands among its color's symbols; a symbol the color does not use goes last. */
export function arcanaSymbolOrder(color: ArcanaContent["color"], symbol: ArcanaSymbol) {
  const order = ARCANA_SYMBOLS[color].indexOf(symbol)
  return order < 0 ? ARCANA_SYMBOLS[color].length : order
}
