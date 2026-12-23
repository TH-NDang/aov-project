/*
 * The browser extension Dark Reader darkens a light page by rewriting its colours one at a time, which loses lines,
 * tints and the look of what is chosen. Every app here has a dark theme of its own, so a reader who has the extension
 * darken a page gets that theme instead, and the extension stands aside: it leaves alone any page that carries its
 * `darkreader-lock` mark. From then on the app's own theme switch decides. The Wiki is always dark, so its index.html
 * carries the mark.
 */
const MARK = "darkreader-lock"

/**
 * Leaves the look of the page to the app's own theme switch, now and on every later visit, where the app's
 * `theme-init.js` reads this note and places the mark before the first paint. `themeKey` is where the app keeps its theme.
 */
export function settleTheme(themeKey: string) {
  try {
    localStorage.setItem(`${themeKey}-settled`, "1")
  } catch {
    // A browser that keeps nothing asks again on the next visit.
  }
  if (document.querySelector(`meta[name="${MARK}"]`)) return
  const mark = document.createElement("meta")
  mark.name = MARK
  document.head.append(mark)
}

/** Calls back once Dark Reader darkens the page, which may be before this runs or at any time after. */
export function onDarkReader(darkened: () => void): () => void {
  const root = document.documentElement
  const look = () => {
    const { darkreaderMode, darkreaderScheme } = root.dataset
    if (darkreaderMode !== "dynamic" || darkreaderScheme !== "dark") return
    observer.disconnect()
    darkened()
  }
  const observer = new MutationObserver(look)
  observer.observe(root, { attributes: true, attributeFilter: ["data-darkreader-mode", "data-darkreader-scheme"] })
  look()
  return () => observer.disconnect()
}
