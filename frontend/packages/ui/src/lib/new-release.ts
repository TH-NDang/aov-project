/*
 * A tab that stays open while new releases go out still knows the file names of its own release. Once a file of that
 * release has left the server, only a page loaded anew knows the names that are there now. These helpers tell such an
 * error apart and load the page anew at most once per release, so a file that stays away cannot loop the tab.
 */

/**
 * What browsers and Vite say when a file of the app could not be fetched: a module asked for by `import()` (Chrome,
 * Firefox, Safari) or the sheet Vite loads with one.
 */
const GONE_FILE = [
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
  /unable to preload css/i,
]

/** Whether an error says a file of the app could not be fetched. */
export function isGoneFile(error: unknown): boolean {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : ""
  return GONE_FILE.some((pattern) => pattern.test(message))
}

/**
 * What a tab keeps of the releases it has loaded the page anew for, now with this one; null where this one is among them
 * already, so that a file which stays away does not load the page over and over.
 */
export function noteRelease(kept: string | null, release: string): string | null {
  let before: unknown[] = []
  try {
    const read: unknown = JSON.parse(kept || "[]")
    if (Array.isArray(read)) before = read
  } catch {
    // What another version of the app kept is not worth reading.
  }
  return before.includes(release) ? null : JSON.stringify([...before, release])
}

/**
 * The release the page runs: the address of its entry script, whose name changes with every build that changes any
 * file of the app.
 */
export function pageRelease(): string {
  const entry = document.querySelector<HTMLScriptElement>('script[type="module"][src]')
  return entry?.src ?? location.pathname
}

/** Whether the page may be loaded anew for a file that is gone: online, and not done yet in this tab for this release. */
export function mayLoadAnew(key: string): boolean {
  if (!navigator.onLine) return false
  try {
    return noteRelease(sessionStorage.getItem(key), pageRelease()) != null
  } catch {
    // A browser that keeps nothing cannot tell, and could go round.
    return false
  }
}

/**
 * Notes in the tab that the page is loaded anew for the release it runs. False where that was done already, or where
 * nothing can be kept.
 */
export function noteLoadingAnew(key: string): boolean {
  try {
    const kept = noteRelease(sessionStorage.getItem(key), pageRelease())
    if (kept) sessionStorage.setItem(key, kept)
    return kept != null
  } catch {
    return false
  }
}

/** Loads the page anew for a file that is gone, where `mayLoadAnew` allows it. Says whether the page is leaving. */
export function loadAnew(key: string): boolean {
  if (!mayLoadAnew(key) || !noteLoadingAnew(key)) return false
  location.reload()
  return true
}
