import type { ComponentProps } from "react"
import { cn } from "@aov/ui/lib/utils"
import { tierName, type HeroTier } from "@aov/ui/lib/hero-tier"
import "./hero-tier-mark.css"

/**
 * The tier of a hero as a small mark, T0 to T4, in the ink of the page alone, so it leans on no colour that means
 * something else: T0 wears a crown and stands out by its shape, the tiers under it a hexagon that fades, T4 nothing.
 * `size` is the height of its text line in pixels; the mark takes a quarter more, which the crown's points need. `sign`
 * says that the hero leans to the tier above or below, where a list tells that much.
 */
export function HeroTierMark({
  tier,
  sign,
  size = 20,
  className,
  style,
  ...rest
}: { tier: HeroTier; sign?: "+" | "−"; size?: number } & Omit<ComponentProps<"span">, "children">) {
  return (
    <span
      {...rest}
      className={cn("aov-hero-tier", className)}
      data-tier={tier}
      data-signed={sign ? "" : undefined}
      style={{ ...style, "--hero-tier-size": `${size}px` } as ComponentProps<"span">["style"]}
    >
      {tierName(tier)}
      {sign}
    </span>
  )
}
