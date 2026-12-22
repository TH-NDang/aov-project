import type { Category, Glyph } from "@aov/ui/lib/battle-map"

/** The kinds of places in the order the page lists them: the monsters a match turns on first, the small print last. */
export const KINDS: readonly Category[] = ["EPIC", "MONSTER", "MINION", "STRUCTURE", "MECHANIC"]

export const KIND_GLYPHS: Record<Category, Glyph> = {
  EPIC: "DRAGON",
  MINION: "MINION",
  STRUCTURE: "TOWER",
  MONSTER: "MONSTER",
  MECHANIC: "EYE",
}
