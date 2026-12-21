import type { CSSProperties } from "react"
import { SKIN_FEATURE_VIEW_BOX, skinFeaturePath, skinFeatureTier, type SkinFeatureKind } from "../lib/skin-features"

type SkinFeatureIconProps = {
  kind: SkinFeatureKind
  /** Width and height of the square; all glyphs share the scale they have in the game. */
  size?: number | string
  /** Shown to screen readers; without it the glyph is decoration. */
  title?: string
  className?: string
  style?: CSSProperties
}

/**
 * The glyph the game puts in front of a line of a skin's feature list (skill effects, sound, voice, backdrop, recall,
 * frame...), redrawn as one path in the colour of the text around it. `data-tier` says how the game colours it, so a
 * page can tint the special ones.
 */
export function SkinFeatureIcon({ kind, size = "1em", title, className, style }: SkinFeatureIconProps) {
  return (
    <svg
      viewBox={SKIN_FEATURE_VIEW_BOX}
      width={size}
      height={size}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      className={className}
      style={style}
      data-skin-feature={kind}
      data-tier={skinFeatureTier(kind)}
    >
      <path d={skinFeaturePath(kind)} fill="currentColor" />
    </svg>
  )
}
