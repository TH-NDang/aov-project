/*
 * A tab's history as a browser keeps it, with a router that writes to it the way React Router's browser history does:
 * each entry's state holds the router's own `usr`, `key` and `idx`. Steps through the history are heard a moment later,
 * as in a browser; `settled()` waits until every step asked for has been heard.
 */

let keys = 0

/** A tab at `url`, its entry holding `state` (the router's first entry when left out). */
export function openTab(url = "https://wiki.example.test/hero", state = { usr: null, key: "default", idx: 0 }) {
  const entries = [{ state: structuredClone(state), url }]
  let at = 0
  let steps = 0
  const listeners = []

  const location = {
    get href() {
      return entries[at].url
    },
  }
  const history = {
    get state() {
      return entries[at].state
    },
    get length() {
      return entries.length
    },
    pushState(state, _unused, url) {
      entries.splice(at + 1, Infinity, {
        state: structuredClone(state),
        url: new URL(url ?? location.href, location.href).href,
      })
      at += 1
    },
    replaceState(state, _unused, url) {
      entries[at] = { state: structuredClone(state), url: new URL(url ?? location.href, location.href).href }
    },
    go(delta) {
      steps += 1
      queueMicrotask(() => {
        steps -= 1
        const next = Math.min(Math.max(at + delta, 0), entries.length - 1)
        if (next === at) return
        at = next
        const event = {
          type: "popstate",
          stopped: false,
          stopImmediatePropagation() {
            this.stopped = true
          },
        }
        for (const listener of [...listeners]) {
          if (event.stopped) break
          listener(event)
        }
      })
    },
    back() {
      this.go(-1)
    },
    forward() {
      this.go(1)
    },
  }
  const window = {
    history,
    location,
    addEventListener: (type, listener) => {
      if (type === "popstate") listeners.push(listener)
    },
  }

  /**
   * The app's router, made after the sheets' watch as in each app's `main.tsx`: where it believes the reader is, and
   * how many steps through the history it heard.
   */
  function makeRouter() {
    const router = {
      url: location.href,
      heard: 0,
      push(path) {
        history.pushState({ usr: null, key: `k${++keys}`, idx: (history.state?.idx ?? 0) + 1 }, "", path)
        router.url = location.href
      },
      replace(path) {
        history.replaceState({ usr: null, key: `k${++keys}`, idx: history.state?.idx ?? 0 }, "", path)
        router.url = location.href
      },
    }
    window.addEventListener("popstate", () => {
      router.heard += 1
      router.url = location.href
    })
    return router
  }

  return {
    window,
    history,
    location,
    makeRouter,
    /** Where the tab stands: its place in the history and how many entries it has. */
    get place() {
      return { at, length: entries.length }
    },
    /** Waits until every step through the history asked for so far, and those they asked for, has been heard. */
    async settled() {
      while (steps > 0) await Promise.resolve()
    },
  }
}
