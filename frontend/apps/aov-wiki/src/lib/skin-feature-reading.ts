import type { HeroSkinFeatures, SkinFeatureLine } from "./hero-api"

/**
 * What a market records of one skin's panel: its lines, that the game shows no panel for it, or nothing yet. The last
 * two look the same in the game's data, so a page has to say which one it is (ADR-064).
 */
export type SkinFeatureReading =
  { state: "listed"; lines: SkinFeatureLine[] } | { state: "none" } | { state: "unrecorded" }

export function skinFeatureReading(features: HeroSkinFeatures, skinKey: string): SkinFeatureReading {
  const lines = features.skins.find((skin) => skin.skinKey === skinKey)?.lines
  if (!lines) return { state: "unrecorded" }

  return lines.length ? { state: "listed", lines } : { state: "none" }
}
