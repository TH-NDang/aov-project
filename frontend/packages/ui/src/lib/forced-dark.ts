/*
 * An extension or a browser that darkens every page rewrites the colours of a light one from outside, which loses
 * lines, tints and the look of what is chosen. Every app here has a dark theme of its own, so a reader who has the page
 * darkened gets that theme instead: whatever still paints over it then finds a dark page and has little to change.
 * Dark Reader, the most used of them, leaves alone any page that carries its `darkreader-lock` mark, so the page is
 * marked as well. From then on the app's own theme switch decides. The Wiki is always dark: its index.html has the mark.
 */
const MARK = "darkreader-lock"
const settled = () => document.querySelector(`meta[name="${MARK}"]`) !== null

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
  if (settled()) return
  const mark = document.createElement("meta")
  mark.name = MARK
  document.head.append(mark)
}

/** Whether the words of the page are light, which in an app's light theme only something from outside makes them. */
function wordsAreLight() {
  const { color } = getComputedStyle(document.body)
  const [red = 0, green = 0, blue = 0] = color.startsWith("rgb") ? (color.match(/[\d.]+/g) ?? []).map(Number) : []
  return red + green + blue > 3 * 160
}

/**
 * Calls back once the page is darkened from outside while the app shows its light theme and nobody has chosen a theme
 * here. An extension may write into the page, which is seen at once, or add a sheet the page cannot see, which is
 * noticed once the page has loaded and whenever the reader comes back to it, such as from the extension's own menu.
 */
export function onForcedDark(isLight: () => boolean, darkened: () => void): () => void {
  const look = () => {
    if (settled() || !isLight() || !wordsAreLight()) return
    stop()
    darkened()
  }
  let later: ReturnType<typeof setTimeout> | undefined
  const loaded = () => {
    look()
    later = setTimeout(look, 1000)
  }
  const observer = new MutationObserver(look)
  const stop = () => {
    observer.disconnect()
    clearTimeout(later)
    window.removeEventListener("load", loaded)
    window.removeEventListener("focus", look)
  }
  observer.observe(document.documentElement, { attributes: true, childList: true })
  observer.observe(document.head, { childList: true })
  window.addEventListener("load", loaded)
  window.addEventListener("focus", look)
  look()
  return stop
}
