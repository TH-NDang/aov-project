import type { ComponentProps } from "react"
import { cn } from "@aov/ui/lib/utils"
import { tierName, type HeroTier } from "@aov/ui/lib/hero-tier"
import "./hero-tier-mark.css"

/**
 * The tier of a hero as a small plate, T0 to T4, in the ink of the page alone: the higher the tier, the more solid the
 * plate, so a column of them reads at a glance and none leans on a colour that means something else. `size` is its
 * height in pixels.
 */
export function HeroTierMark({
  tier,
  size = 20,
  className,
  style,
  ...rest
}: { tier: HeroTier; size?: number } & Omit<ComponentProps<"span">, "children">) {
  return (
    <span
      {...rest}
      className={cn("aov-hero-tier", className)}
      data-tier={tier}
      style={{ ...style, "--hero-tier-size": `${size}px` } as ComponentProps<"span">["style"]}
    >
      {tierName(tier)}
    </span>
  )
}
