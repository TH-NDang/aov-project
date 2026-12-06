import { NavigationType, UNSAFE_createBrowserHistory, parsePath, type HistoryRouterProps, type To } from "react-router"
import { addsEntry } from "./page-steps.ts"

type History = HistoryRouterProps["history"]
type Listener = Parameters<History["listen"]>[0]

/** The place of the entry in view in this visit's history, the first page of the visit at 0. */
export const entryIndex = () => (window.history.state as { idx?: number } | null)?.idx ?? 0

/** Whether this visit has a page before the one in view, so Back stays on the site. */
export const hasPageBefore = () => entryIndex() > 0

/**
 * The browser's history with one entry for each page read: a step within the page in view (`addsEntry`) takes the place
 * of its entry instead of adding one, so Back, and the swipe back of a phone, leave a page in one step however many tabs,
 * filters or games were opened on it. Its address still holds them, for a link or a reload. Such a step is told to the
 * app as a push all the same, as the reader went somewhere by it: only the browser keeps one entry for it.
 */
export function pageHistory(): History {
  const browser = UNSAFE_createBrowserHistory({ window, v5Compat: true })
  // Whether the last step was a push that took the place of its entry.
  let within = false
  const told = (action: NavigationType) => (within && action === NavigationType.Replace ? NavigationType.Push : action)
  return {
    get action() {
      return told(browser.action)
    },
    get location() {
      return browser.location
    },
    createHref: (to: To) => browser.createHref(to),
    createURL: (to: To) => browser.createURL(to),
    encodeLocation: (to: To) => browser.encodeLocation(to),
    push(to: To, state?: unknown) {
      within = !addsEntry(browser.location, typeof to === "string" ? parsePath(to) : to)
      if (within) browser.replace(to, state)
      else browser.push(to, state)
    },
    replace(to: To, state?: unknown) {
      within = false
      browser.replace(to, state)
    },
    go: (delta: number) => browser.go(delta),
    listen: (listener: Listener) =>
      browser.listen((update) => {
        if (update.action === NavigationType.Pop) within = false
        listener({ ...update, action: told(update.action) })
      }),
  }
}
