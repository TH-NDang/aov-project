import type { HeroSkinFeatures, SkinFeatureLine } from "./hero-api"

/**
 * What a market records of one skin's panel: its lines and whether they come to almost nothing, that the game shows no
 * panel for it, or nothing yet. The last two look the same in the game's data, so a page has to say which one it is (ADR-064).
 */
export type SkinFeatureReading =
  { state: "listed"; lines: SkinFeatureLine[]; almostNone: boolean } | { state: "none" } | { state: "unrecorded" }

export function skinFeatureReading(features: HeroSkinFeatures, skinKey: string): SkinFeatureReading {
  const skin = features.skins.find((entry) => entry.skinKey === skinKey)
  if (!skin) return { state: "unrecorded" }
  if (!skin.lines.length) return { state: "none" }

  return { state: "listed", lines: skin.lines, almostNone: skin.almostNone === true }
}
