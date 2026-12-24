import { StoredPicture } from "./stored-picture"

/**
 * A logo in the version drawn for the background it stands on. Both images are in the page and stream.css shows the
 * one that suits the theme, or the dark one on a stage, so prerendered pages and a theme switch need no script. A
 * logo with a single version brings the background it was drawn for along, where it stands on the other one.
 */
/**
 * Tells a picture that has already arrived, for the times its load event goes unheard: a picture from the cache can
 * finish before the page listens, and a part kept aside for later (a tab not shown yet) hears no events at all. React
 * attaches a ref again when such a part is shown, so the picture is checked then.
 */
export function arrivedRef(onLoad?: () => void) {
  return (node: HTMLImageElement | null) => {
    if (onLoad && node?.complete && node.naturalWidth > 0) onLoad()
  }
}

export function ThemedLogo({
  src,
  darkSrc,
  alt = "",
  className = "",
  drawn,
  onLoad,
  onError,
}: {
  src?: string | null
  darkSrc?: string | null
  alt?: string
  className?: string
  /** The widest it is drawn, in CSS pixels; most logos are small. */
  drawn?: number
  onLoad?: (url: string) => void
  onError?: (url: string) => void
}) {
  const image = (url: string, version: string) => (
    <StoredPicture
      key={url}
      ref={arrivedRef(onLoad && (() => onLoad(url)))}
      className={`${version} ${className}`.trim() || undefined}
      data-single={version === "logo-only" || version === "logo-dark-only" || undefined}
      src={url}
      drawn={drawn}
      alt={alt}
      loading="lazy"
      decoding="async"
      onLoad={onLoad && (() => onLoad(url))}
      onError={onError && (() => onError(url))}
    />
  )
  // The same image in both places suits both backgrounds, so it stands on either as it is.
  if (src && src === darkSrc) return image(src, "")
  if (src && darkSrc)
    return (
      <>
        {image(src, "logo-light")}
        {image(darkSrc, "logo-dark")}
      </>
    )
  if (src) return image(src, "logo-only")
  return darkSrc ? image(darkSrc, "logo-dark-only") : null
}
