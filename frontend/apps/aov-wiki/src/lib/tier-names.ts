const ROMAN_TIERS = ["I", "II", "III"]

/** A tier as the game numbers it. */
export const romanTier = (tier: number) => ROMAN_TIERS[tier - 1] ?? String(tier)
