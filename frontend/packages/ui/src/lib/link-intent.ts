/** How a reader came to a link: the pointer over it, a finger on it, or the focus on it. */
export type LinkIntent = "point" | "touch" | "focus"

const HOW: Record<string, LinkIntent> = { pointerover: "point", touchstart: "touch", focusin: "focus" }

/**
 * The address inside an app served under `base` (its base URL without the last slash) that the link at `target` leads
 * to, or null for one that leaves the app or opens elsewhere.
 */
export function linkAddress(target: EventTarget | null, base: string): string | null {
  const link = target instanceof Element ? target.closest<HTMLAnchorElement>("a[href]") : null
  if (!link || link.origin !== location.origin || (link.target && link.target !== "_self")) return null
  const { pathname } = link
  if (pathname !== base && !pathname.startsWith(`${base}/`)) return null
  return pathname.slice(base.length) || "/"
}

/**
 * Tells `near` when the pointer, a finger or the focus comes to a link inside the app served under `base`, and `away`
 * when the pointer leaves one, so what the link opens can be asked for before it is followed. Returns the way to stop.
 */
export function watchLinkIntent(
  base: string,
  near: (address: string, how: LinkIntent) => void,
  away?: () => void,
): () => void {
  const onNear = (event: Event) => {
    const address = linkAddress(event.target, base)
    if (address !== null) near(address, HOW[event.type])
  }
  const onAway = (event: Event) => {
    if (linkAddress(event.target, base) !== null) away?.()
  }
  document.addEventListener("pointerover", onNear, { passive: true })
  document.addEventListener("touchstart", onNear, { passive: true })
  document.addEventListener("focusin", onNear)
  if (away) document.addEventListener("pointerout", onAway, { passive: true })
  return () => {
    document.removeEventListener("pointerover", onNear)
    document.removeEventListener("touchstart", onNear)
    document.removeEventListener("focusin", onNear)
    document.removeEventListener("pointerout", onAway)
  }
}

/** Whether the reader asked the browser to spend little data, so nothing is fetched before they ask for it. */
export const savesData = () => (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true
