import type { CSSProperties, ReactNode } from "react"
import "./gear-frame.css"

/** The kinds of gear a hero takes into a game, each with the shape the game draws it in. */
export type GearKind = "item" | "enchantment" | "arcana" | "spell"

const KIND_NAMES: Record<string, GearKind> = {
  item: "item",
  items: "item",
  enchantment: "enchantment",
  enchantments: "enchantment",
  arcana: "arcana",
  spell: "spell",
  spells: "spell",
}

/** The gear kind of a catalog or reference kind (`items`, `spell`…), or undefined for kinds that are not gear. */
export const gearKindOf = (kind: string | null | undefined): GearKind | undefined =>
  kind ? KIND_NAMES[kind] : undefined

/**
 * The socket an item, enchantment, arcana or spell is drawn in: the game's shape for its kind, a metal rim and a dark
 * well that cuts the picture to that shape. `children` is the picture (an `img` or an icon component), drawn to fill
 * the well. The size is the user's: `size` in pixels, or a class that sets width and height.
 */
export function GearFrame({
  kind,
  size,
  empty = false,
  lit = false,
  className,
  style,
  children,
}: {
  kind: GearKind
  size?: number
  /** Nothing is known in this slot; `children` may hold a mark such as "?". */
  empty?: boolean
  /** The chosen one among others. */
  lit?: boolean
  className?: string
  style?: CSSProperties
  children?: ReactNode
}) {
  return (
    <span
      className={className ? `aov-gear ${className}` : "aov-gear"}
      data-gear={kind}
      data-empty={empty || undefined}
      data-lit={lit || undefined}
      style={size ? { width: size, height: size, ...style } : style}
    >
      <span className="aov-gear-art">{children}</span>
    </span>
  )
}
