import type { ComponentProps } from "react"
import { cn } from "@aov/ui/lib/utils"
import { aovMarkUrl } from "../lib/brand"
import { PRODUCT_WORDS, SITE_BRAND, type Product } from "../lib/product-names"

export function AovMark({ className, ...props }: Omit<ComponentProps<"img">, "src" | "alt">) {
  return <img src={aovMarkUrl} alt="" width={32} height={32} className={cn("size-8 shrink-0", className)} {...props} />
}

export function AovWordmark({ product = "wiki", className }: { product?: Product; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-baseline gap-[0.14em] font-sans leading-none tracking-[-0.04em] whitespace-nowrap not-italic",
        className,
      )}
    >
      <span className="font-bold">{SITE_BRAND}</span> <span className="font-semibold">{PRODUCT_WORDS[product]}</span>
    </span>
  )
}
