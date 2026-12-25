import { useState, type ComponentPropsWithRef } from "react"
import { sizedImageSources, type SizedImageSources } from "@aov/ui/lib/sized-image"

/**
 * A picture kept in Media, fetched as the copy made for the size it is drawn at (ADR-055): a logo is shown some tens of
 * pixels wide and may be stored thousands wide. A copy that cannot be had gives way to the full-size picture, and
 * `onError` hears only when that fails too. A picture from anywhere else is fetched as it is.
 */
export function StoredPicture({
  src,
  drawn = 64,
  onError,
  ...image
}: Omit<ComponentPropsWithRef<"img">, "src" | "srcSet"> & {
  src: string
  /** The widest it is drawn, in CSS pixels. */
  drawn?: number
}) {
  const [whole, setWhole] = useState<string | null>(null)
  const { original, ...sources }: SizedImageSources = whole === src ? { src } : sizedImageSources(src, drawn)
  return <img {...image} {...sources} onError={(event) => (original ? setWhole(src) : onError?.(event))} />
}
