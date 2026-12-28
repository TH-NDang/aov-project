import type { AbilityDigits, IdeaKind, ItemRow } from "./matchup-file"
import type { MatchupHero, MatchupModel } from "./matchup-model"

/** An item built less often than this, in percent, is not suggested. */
const RARELY = 3
/** From this share on, an item is there for protection rather than for the build. */
const MOSTLY = 50
/** Below this many games what a hero builds is told by its order alone, not in percent. */
export const ENOUGH_SEATS = 20

/** Items that answer one thing a hero does. */
export interface ItemIdea {
  kind: IdeaKind
  abilities: AbilityDigits
  /** The thing is stealing life, not healing. */
  steals: boolean
  items: string[]
}

/** Whether an item is bought or swapped in as protection: by physical heroes, or by magic ones. */
export const guards = (item: ItemRow, magic = false) => (item.guard?.[magic ? 1 : 0] ?? 0) >= MOSTLY

/** The roles that build an item for itself: a protective one only where it is no protection, which is for mages. */
export const rolesOf = (item: ItemRow) =>
  (item.roles ?? []).filter(([role]) => !item.guard || (role === "MAGE" && !guards(item, true)))

/**
 * What to think of against a hero: a group for each thing its kit does, the most telling first, with the items that are
 * hot; or, for a chosen hero to play, with those it really builds. Items with a counted percentage stand above the
 * groups already, so they are left out, unless one hero's own items are asked for.
 */
export function itemIdeas(model: MatchupModel, hero: MatchupHero, player?: MatchupHero): ItemIdea[] {
  const counted = hero.counted ?? []
  const used = new Set(player ? [] : counted.map(([item]) => item))
  const most = player || counted.length < 3 ? 3 : 2
  const fits = player ? 25 : 35
  const share = (item: string) => (player ? (player.builds?.[item] ?? 0) : (model.items.get(item)?.hot ?? 0))
  const ideas: ItemIdea[] = []
  for (const [kind, abilities, steals, fit, all] of hero.ideas ?? []) {
    if (ideas.length >= most || (fit < fits && ideas.length >= 2)) break
    const items = all.filter((item) => !used.has(item) && share(item) >= RARELY).sort((a, b) => share(b) - share(a))
    if (!items.length) continue
    for (const item of items) used.add(item)
    ideas.push({ kind, abilities, steals: !!steals, items })
  }
  return ideas
}

/** Whether a hero can hide, so that an item to see with answers its stealth. */
export const hides = (hero: MatchupHero) => !!hero.ideas?.some(([kind]) => kind === "stealth")
