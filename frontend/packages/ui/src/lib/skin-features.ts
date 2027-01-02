import { skinFeatureShapes } from "../assets/skin-features/paths.ts"

/** A line of a skin's feature list in the game, by the glyph the game puts in front of it. */
export type SkinFeatureKind = keyof typeof skinFeatureShapes

/**
 * How the game colours the glyph: `plain` lines are light blue, `special` ones gold, `exclusive` ones (a skin that
 * changes something outside the hero, such as a dragon) blue to pink. A page can use it to give colour only where it
 * means something; the glyph itself is drawn in the text colour.
 */
export type SkinFeatureTier = "plain" | "special" | "exclusive"

/** The box every glyph is drawn in: the game slot with its empty edge trimmed, the same for all glyphs. */
export const SKIN_FEATURE_VIEW_BOX = "1.5 1.5 21 21"

export const SKIN_FEATURE_KINDS = Object.keys(skinFeatureShapes) as SkinFeatureKind[]

const TIERS: Partial<Record<SkinFeatureKind, SkinFeatureTier>> = {
  look: "special",
  star: "special",
  shades: "special",
  burst: "special",
  pose: "special",
  ace: "special",
  wings: "exclusive",
  monster: "exclusive",
}

export function skinFeatureTier(kind: SkinFeatureKind): SkinFeatureTier {
  return TIERS[kind] ?? "plain"
}

export function skinFeaturePath(kind: SkinFeatureKind): string {
  return skinFeatureShapes[kind]
}
