/**
 * Pictures from Media are stored at full size, and wiki-service keeps a copy of each one at every width of
 * `COPY_WIDTHS` beside it in the bucket, made on upload (ADR-055): `/assets/{asset}/{version}.{ext}` has
 * `/assets/{asset}/{version}/w{width}.webp`, never wider than the picture itself. With `VITE_IMAGE_RESIZE=copies`
 * each picture is asked for at the width it is drawn, from those copies.
 *
 * `VITE_IMAGE_RESIZE=cloudflare` asks Cloudflare's image transformations instead, as before the copies existed. Their
 * free plan makes 5,000 new copies a month; past that `onerror=redirect` sends the reader to the full-size picture.
 * Any other value leaves every address as it is.
 *
 * Either way a copy that cannot be had falls back to the full-size picture: `WikiImage` on the Wiki and `StoredPicture`
 * on Stream try `original` once.
 */
export type ImageResize = "copies" | "cloudflare" | "off"

/**
 * The widths of the copies kept beside every picture. They must stay those of `wiki.media.copies.widths` in
 * wiki-service. Frames are sized to them (768 for the large artwork, its sharp copy 1536).
 */
const COPY_WIDTHS = [128, 256, 384, 768, 1536]

/** The widths asked of Cloudflare: each is a separate copy in its cache, so a short list lets readers share them. */
const CLOUDFLARE_WIDTHS = [64, 128, 256, 384, 768, 1536]

/** The options of the Cloudflare copies. */
const CLOUDFLARE_OPTIONS = "fit=scale-down,format=auto,quality=82,onerror=redirect"

/** The resize mode a build was made with, from its `VITE_IMAGE_RESIZE`. */
export function imageResizeMode(value: string | undefined): ImageResize {
  return value === "copies" || value === "cloudflare" ? value : "off"
}

const MODE = imageResizeMode(import.meta.env?.VITE_IMAGE_RESIZE)

/** The address of a Media picture resized to at least `width` pixels, or the address unchanged. */
export function resizedImageUrl(url: string, width: number, mode: ImageResize = MODE): string {
  if (mode === "off") return url
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return url
  }
  if (!/^https?:$/.test(parsed.protocol) || !parsed.pathname.startsWith("/assets/")) return url
  if (mode === "copies") {
    const stem = parsed.pathname.match(/^(\/assets\/[^/]+\/[^/.]+)\.[a-z0-9]+$/i)?.[1]
    if (!stem) return url
    return `${parsed.origin}${stem}/w${widthFor(width, COPY_WIDTHS)}.webp`
  }
  return `${parsed.origin}/cdn-cgi/image/width=${widthFor(width, CLOUDFLARE_WIDTHS)},${CLOUDFLARE_OPTIONS}${parsed.pathname}`
}

/** The first listed width that covers `width`, or the largest. */
function widthFor(width: number, widths: number[]) {
  return widths.find((candidate) => candidate >= width) ?? widths[widths.length - 1]
}

export interface SizedImageSources {
  src: string
  srcSet?: string
  /** The full-size picture, for when the resized one cannot be had. */
  original?: string
}

/** The sources of a picture drawn `cssWidth` pixels wide: one copy for ordinary screens and one for sharp ones. */
export function sizedImageSources(url: string, cssWidth: number, mode: ImageResize = MODE): SizedImageSources {
  const single = resizedImageUrl(url, cssWidth, mode)
  if (single === url) return { src: url }
  const double = resizedImageUrl(url, cssWidth * 2, mode)
  return { src: single, srcSet: single === double ? undefined : `${single} 1x, ${double} 2x`, original: url }
}

/** Starts loading a picture that is about to be drawn `cssWidth` pixels wide, at the size it will be drawn. */
export function preloadPicture(url: string, cssWidth: number) {
  const sources = sizedImageSources(url, cssWidth)
  const image = new Image()
  if (sources.srcSet) image.srcset = sources.srcSet
  image.src = sources.src
}
