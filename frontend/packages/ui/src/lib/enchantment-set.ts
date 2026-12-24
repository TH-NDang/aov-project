/**
 * An enchantment set as the game builds it (ADR-026): five slots, the first three the primary branch's tiers I, II and
 * III, the last two from other branches. Two secondary enchantments of one branch are its tiers I and II; of two
 * branches, both are tier I. The helpers keep a set valid while a player changes one part of it.
 */
export interface SetEnchantment {
  id: string
  branchCode: string
  tier: number
  position: number | null
}

export type EnchantmentSet = (string | null)[]

export const SET_SLOTS = 5
export const PRIMARY_SLOTS = [1, 2, 3] as const
export const SECONDARY_SLOTS = [4, 5] as const

export const emptySet = (): EnchantmentSet => Array.from({ length: SET_SLOTS }, () => null)

/** A tier's enchantments in the game's order: by position, unknown positions last. */
export function tierOf(enchantments: readonly SetEnchantment[], branchCode: string, tier: number) {
  return enchantments
    .filter((entry) => entry.branchCode === branchCode && entry.tier === tier)
    .sort((a, b) => (a.position ?? 99) - (b.position ?? 99) || a.id.localeCompare(b.id))
}

const find = (enchantments: readonly SetEnchantment[], id: string | null | undefined) =>
  id ? enchantments.find((entry) => entry.id === id) : undefined

export function slotEnchantment(set: EnchantmentSet, slot: number, enchantments: readonly SetEnchantment[]) {
  return find(enchantments, set[slot - 1])
}

export function primaryBranch(set: EnchantmentSet, enchantments: readonly SetEnchantment[]) {
  return slotEnchantment(set, 1, enchantments)?.branchCode ?? null
}

/** A pick as the pairing rule reads it: its tier and its branch. */
export type TierPick = { tier: number; branchCode?: string | null }

/**
 * Whether a secondary pick goes with the tier I in the first secondary place: the tier II of its branch, or a tier I of
 * another branch. Two tier II never stand together, nor two tier I of one branch.
 */
export const pairsWith = (first: TierPick, other: TierPick) =>
  other.tier === 2 ? other.branchCode === first.branchCode : other.tier === 1 && other.branchCode !== first.branchCode

/**
 * What a secondary place offers, branch by branch with the tier each gives there. The first place (0) takes a tier I of
 * any branch but the primary one. The second (1) opens once the first holds a pick and takes what pairs with it: the
 * tier II of its branch, then a tier I of each other branch. Every screen that sets secondary emblems asks this, so
 * none offers a pick the game refuses.
 */
export function secondaryOffer(
  place: 0 | 1,
  primary: string | null | undefined,
  first: TierPick | null | undefined,
  branches: readonly string[],
): { branch: string; tier: number }[] {
  const others = branches.filter((code) => code !== primary)
  if (place === 0) return others.map((branch) => ({ branch, tier: 1 }))
  if (!first) return []
  return [
    ...(first.branchCode && others.includes(first.branchCode) ? [{ branch: first.branchCode, tier: 2 }] : []),
    ...others.filter((branch) => branch !== first.branchCode).map((branch) => ({ branch, tier: 1 })),
  ]
}

/** The tier a secondary slot takes: the second is tier II when it shares the first one's branch. */
export function secondaryTier(
  set: EnchantmentSet,
  slot: 4 | 5,
  branchCode: string,
  enchantments: readonly SetEnchantment[],
) {
  const first = slotEnchantment(set, 4, enchantments)
  return slot === 5 && first && pairsWith(first, { tier: 2, branchCode }) ? 2 : 1
}

/** What a slot may hold now: the primary branch's tier, or a secondary branch's allowed tier. */
export function slotChoices(
  set: EnchantmentSet,
  slot: number,
  enchantments: readonly SetEnchantment[],
  branchCode = slot <= 3 ? primaryBranch(set, enchantments) : slotEnchantment(set, slot, enchantments)?.branchCode,
) {
  if (!branchCode) return []
  const tier = slot <= 3 ? slot : secondaryTier(set, slot as 4 | 5, branchCode, enchantments)
  return tierOf(enchantments, branchCode, tier)
}

/** Fills the secondary slots with the first choices that keep the set valid, keeping what still fits. */
function settleSecondary(set: EnchantmentSet, enchantments: readonly SetEnchantment[], branches: readonly string[]) {
  const next = [...set]
  const primary = primaryBranch(next, enchantments)
  const others = branches.filter((code) => code !== primary)
  for (const slot of SECONDARY_SLOTS) {
    const current = slotEnchantment(next, slot, enchantments)
    const branch = current && current.branchCode !== primary ? current.branchCode : others[0]
    if (!branch) {
      next[slot - 1] = null
      continue
    }
    const choices = slotChoices(next, slot, enchantments, branch)
    next[slot - 1] = choices.some((entry) => entry.id === current?.id) ? current!.id : (choices[0]?.id ?? null)
  }
  return next
}

/** A whole set for a primary branch: its first enchantment of each tier, then the first valid secondaries. */
export function startSet(branchCode: string, enchantments: readonly SetEnchantment[], branches: readonly string[]) {
  const set = emptySet()
  for (const slot of PRIMARY_SLOTS) set[slot - 1] = tierOf(enchantments, branchCode, slot)[0]?.id ?? null
  return settleSecondary(set, enchantments, branches)
}

/** Another primary branch: its tiers take slots 1 to 3, and a secondary of that branch moves elsewhere. */
export function choosePrimaryBranch(
  set: EnchantmentSet,
  branchCode: string,
  enchantments: readonly SetEnchantment[],
  branches: readonly string[],
) {
  const next = [...set]
  for (const slot of PRIMARY_SLOTS) next[slot - 1] = tierOf(enchantments, branchCode, slot)[0]?.id ?? null
  for (const slot of SECONDARY_SLOTS)
    if (slotEnchantment(next, slot, enchantments)?.branchCode === branchCode) next[slot - 1] = null
  return settleSecondary(
    next,
    enchantments,
    branches.filter((code) => code !== branchCode),
  )
}

/** Another branch for a secondary slot: its first allowed enchantment, and the other secondary kept valid. */
export function chooseSecondaryBranch(
  set: EnchantmentSet,
  slot: 4 | 5,
  branchCode: string,
  enchantments: readonly SetEnchantment[],
) {
  const next = [...set]
  next[slot - 1] = slotChoices(next, slot, enchantments, branchCode)[0]?.id ?? null
  const other = slot === 4 ? 5 : 4
  const otherEntry = slotEnchantment(next, other, enchantments)
  if (otherEntry) {
    const allowed = slotChoices(next, other, enchantments, otherEntry.branchCode)
    if (!allowed.some((entry) => entry.id === otherEntry.id)) next[other - 1] = allowed[0]?.id ?? null
  }
  return next
}

/** One enchantment for a slot, as long as the slot may hold it. */
export function chooseEnchantment(
  set: EnchantmentSet,
  slot: number,
  id: string,
  enchantments: readonly SetEnchantment[],
) {
  const entry = find(enchantments, id)
  if (!entry || !slotChoices(set, slot, enchantments, entry.branchCode).some((choice) => choice.id === id)) return set
  const next = [...set]
  next[slot - 1] = id
  return next
}

/**
 * A secondary enchantment pressed on a board that shows them all, without a slot chosen first. A tier I takes the place
 * of the one of its branch; from another branch it joins the first pick, or, with two tier I in the set, the later one,
 * the earlier giving way. A tier II stands with the tier I of its branch, which comes along when the set has none.
 */
export function placeSecondary(set: EnchantmentSet, id: string, enchantments: readonly SetEnchantment[]) {
  const entry = find(enchantments, id)
  if (!entry || entry.tier > 2 || entry.branchCode === primaryBranch(set, enchantments)) return set
  const held = SECONDARY_SLOTS.flatMap((slot) => slotEnchantment(set, slot, enchantments) ?? [])
  const own = held.find((other) => other.tier === 1 && other.branchCode === entry.branchCode)
  if (entry.tier === 2) {
    const first = own ?? tierOf(enchantments, entry.branchCode, 1)[0]
    return first ? [...set.slice(0, PRIMARY_SLOTS.length), first.id, id] : set
  }
  if (own) return set.map((other) => (other === own.id ? id : other))
  const kept = held.filter((other) => other.tier === 1).at(-1)
  return [...set.slice(0, PRIMARY_SLOTS.length), ...(kept ? [kept.id, id] : [id, null])]
}

/** The branches a secondary slot may take: any but the primary one. */
export function secondaryBranches(
  set: EnchantmentSet,
  enchantments: readonly SetEnchantment[],
  branches: readonly string[],
) {
  const primary = primaryBranch(set, enchantments)
  return branches.filter((code) => code !== primary)
}
