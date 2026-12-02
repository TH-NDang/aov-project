import type {
  ArcanaAllocation,
  EnchantmentAllocation,
  Lane,
  Reference,
  SuggestedCombo,
  SuggestedPart,
  SuggestedPick,
} from "@aov/community-contracts"
import { LANE_LABELS } from "@/lib/lanes"
import { isArcanaColor, wholeEmblemSet } from "./loadout"

/** The classes of a hero as the Wiki names them. */
const ROLE_LABELS: Record<string, string> = {
  TANK: "Đỡ đòn",
  WARRIOR: "Đấu sĩ",
  ASSASSIN: "Sát thủ",
  MAGE: "Pháp sư",
  MARKSMAN: "Xạ thủ",
  SUPPORT: "Trợ thủ",
}

/** The suggestions of one part and where they come from, in words. */
export type PartSuggestions = { part: SuggestedPart; source: string }

/** A suggested pick with the catalogue entry it names. */
export type Suggested = { pick: SuggestedPick; reference: Reference }

/** How many players took it, in a word or two. */
export const takenTimes = (games: number) => `${games} trận`

/**
 * Where the suggestions of a part come from, in a few words: the games of the hero, the heroes most like it, or its
 * class and lane. Nothing when the part has none.
 */
export function suggestionSource(
  part: SuggestedPart | undefined,
  hero: { name: string; roles: string[]; lane?: Lane | null },
  heroes: Reference[],
): string | null {
  if (!part?.picks.length) return null
  switch (part.basis) {
    case "HERO":
      return `${takenTimes(part.games)} của ${hero.name}`
    case "RELATED": {
      const names = part.heroes.flatMap((id) => heroes.find((entry) => entry.id === id)?.name ?? [])
      const more = names.length > 2 ? ` +${names.length - 2}` : ""
      return names.length ? `Tướng giống: ${names.slice(0, 2).join(", ")}${more}` : "Tướng giống"
    }
    case "NATURE": {
      const nature = [
        ...hero.roles.map((role) => ROLE_LABELS[role] ?? role),
        ...(hero.lane ? [LANE_LABELS[hero.lane].name] : []),
      ]
      return nature.length ? `Theo vai trò: ${nature.join(" · ")}` : "Theo vai trò"
    }
    case "NONE":
      return null
  }
}

/** The picks the catalogue holds, as they come, at most `limit` of those `keep` lets through. */
export function suggested(
  part: SuggestedPart | undefined,
  references: Reference[],
  limit: number,
  keep: (pick: SuggestedPick, reference: Reference) => boolean = () => true,
): Suggested[] {
  const byId = new Map(references.map((reference) => [reference.id, reference]))
  const found: Suggested[] = []
  for (const pick of part?.picks ?? []) {
    const reference = byId.get(pick.id)
    if (reference && keep(pick, reference)) found.push({ pick, reference })
    if (found.length >= limit) break
  }
  return found
}

/**
 * The emblems of a whole set as a player records them, or null where the catalogue lacks one of them or the set breaks
 * the game's rules, as one recorded before the rules were checked may.
 */
export function emblemSet(combo: SuggestedCombo, emblems: Reference[]): EnchantmentAllocation[] | null {
  const entries: EnchantmentAllocation[] = []
  for (const pick of combo.picks) {
    const emblem = emblems.find((entry) => entry.id === pick.id)
    if (!emblem) return null
    entries.push({
      selection: { id: emblem.id, name: emblem.name },
      primary: !!pick.primary,
      tier: pick.tier ?? emblem.tier ?? 1,
      branchCode: emblem.branchCode ?? undefined,
    })
  }
  return wholeEmblemSet(entries) ? entries : null
}

/** The stones of a whole page as a player records them, or null where the catalogue lacks one of them. */
export function arcanaPage(combo: SuggestedCombo, stones: Reference[]): ArcanaAllocation[] | null {
  const entries: ArcanaAllocation[] = []
  for (const pick of combo.picks) {
    const stone = stones.find((entry) => entry.id === pick.id)
    if (!stone || !isArcanaColor(stone.color) || !pick.count) return null
    entries.push({ selection: { id: stone.id, name: stone.name }, color: stone.color, count: pick.count })
  }
  return entries
}

/** The first whole set or page the catalogue holds all of, made into entries. */
export function firstCombo<T>(
  part: SuggestedPart | undefined,
  make: (combo: SuggestedCombo) => T[] | null,
): { combo: SuggestedCombo; entries: T[] } | null {
  for (const combo of part?.combos ?? []) {
    const entries = make(combo)
    if (entries) return { combo, entries }
  }
  return null
}

/** Whether two lists hold the same entries, told apart by `key`, whatever their order. */
export function sameEntries<T>(one: T[], other: T[], key: (entry: T) => string) {
  if (one.length !== other.length) return false
  const keys = new Set(one.map(key))
  return other.every((entry) => keys.has(key(entry)))
}
