import { useState, type ComponentPropsWithRef } from "react"
import type { CircuitMarkId } from "@aov/ui/lib/circuit-marks"
import { StreamCircuitMark } from "./stream-circuit-mark"
import { StoredPicture } from "./stored-picture"
import { arrivedRef, ThemedLogo } from "./themed-logo"

/**
 * A picture on its plate, with a monogram while it is missing. The plate follows the theme, and a logo shows the
 * version drawn for it; when that one fails to load the other takes its place. What else it is given goes to the plate,
 * so that it can show its team or player at a glance as their name does (`EntityPicture`).
 */
export function StreamImage({
  src,
  darkSrc,
  name,
  logo = false,
  mark,
  drawn,
  className = "",
  ...plate
}: Omit<ComponentPropsWithRef<"span">, "children" | "className"> & {
  src?: string | null
  darkSrc?: string | null
  name: string
  /** A logo is drawn whole and inset from the plate's edge; a photo fills the plate. */
  logo?: boolean
  /** A circuit's mark, drawn on the plate in place of its logo. */
  mark?: CircuitMarkId
  /** How wide the plate is, in CSS pixels, where it is wider than most (64). */
  drawn?: number
  className?: string
}) {
  const [failed, setFailed] = useState<string[]>([])
  const [loaded, setLoaded] = useState<string[]>([])
  const usable = (url: string | null | undefined) => (url && !failed.includes(url) ? url : null)
  const light = usable(src)
  const dark = usable(darkSrc)
  const shown = light || dark
  const add = (url: string) => (urls: string[]) => (urls.includes(url) ? urls : [...urls, url])
  const load = (url: string) => setLoaded(add(url))
  const fail = (url: string) => setFailed(add(url))
  // The version of a logo the other theme shows never loads.
  const ready = [logo ? dark : null, shown].some((url) => url && loaded.includes(url))
  if (mark)
    return (
      <span {...plate} className={`stream-image ${className}`} data-mark="">
        <StreamCircuitMark mark={mark} title={name} />
      </span>
    )
  return (
    <span
      {...plate}
      className={`stream-image ${className}`}
      data-logo={logo || undefined}
      data-ready={ready || undefined}
    >
      {shown && logo ? (
        <ThemedLogo src={light} darkSrc={dark} drawn={drawn} alt={name} onLoad={load} onError={fail} />
      ) : shown ? (
        <StoredPicture
          key={shown}
          ref={arrivedRef(() => load(shown))}
          src={shown}
          drawn={drawn}
          alt={name}
          loading="lazy"
          decoding="async"
          onLoad={() => load(shown)}
          onError={() => fail(shown)}
        />
      ) : (
        <span aria-label={name}>{name.slice(0, 2).toLocaleUpperCase("vi-VN") || "?"}</span>
      )}
    </span>
  )
}
