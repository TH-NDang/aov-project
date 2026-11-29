/**
 * What the static page the server sent says about itself (static-pages.ts), read once before the app replaces it.
 * Every page names the internal path it was written for, so its address resolves before the slug index arrives; a
 * hero page also names its hero, so the page can ask for the hero's details while the hero list still loads.
 */
let captured: { path: string; internalPath?: string; heroId?: string } | undefined

export function capturePrerenderedPage() {
  const element = document.querySelector<HTMLElement>("[data-prerendered]")
  captured = {
    path: window.location.pathname,
    internalPath: element?.dataset.internalPath || undefined,
    heroId: element?.dataset.heroId || undefined,
  }
}

/** The internal path of the static page served at `address`, the address the reader opened. */
export function prerenderedInternalPath(address: string) {
  return captured?.path === address ? captured.internalPath : undefined
}

/** The hero the static page for `internalPath` was written for, while the reader is still on the page it was served for. */
export function prerenderedHeroId(internalPath: string) {
  return captured?.internalPath === internalPath && captured.path === window.location.pathname
    ? captured.heroId
    : undefined
}
