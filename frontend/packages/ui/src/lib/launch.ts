import { dayKeyInZone, type TimeValue } from "./time-zone.ts"

/**
 * The day the public apps plan to open, on the calendar of Vietnam. Until then both say that they are a beta
 * (beta-bar.tsx); a new day here changes that everywhere and shows the bar again to readers who closed it.
 */
export const LAUNCH_DAY = "2027-01-12"
const LAUNCH_ZONE = "Asia/Ho_Chi_Minh"

/** Whether the launch is still to come at `now`: false from the first minute of the day itself. */
export const beforeLaunch = (now: TimeValue = Date.now()) => dayKeyInZone(now, LAUNCH_ZONE) < LAUNCH_DAY

/** One key for both apps, which share an address: a bar closed in one stays closed in the other. */
const CLOSED_KEY = "aov-beta-bar-closed"
const listeners = new Set<() => void>()
/** The launch day of the bar the reader closed, for a browser that keeps nothing as well. */
let closed: string | null | undefined

function closedDay() {
  if (closed === undefined) {
    try {
      closed = localStorage.getItem(CLOSED_KEY)
    } catch {
      closed = null
    }
  }
  return closed
}

/** The beta bar's place on the page: whether it shows, and the way to close it for good. */
export const betaBar = {
  shows: () => closedDay() !== LAUNCH_DAY && beforeLaunch(),
  close() {
    closed = LAUNCH_DAY
    try {
      localStorage.setItem(CLOSED_KEY, LAUNCH_DAY)
    } catch {
      // It then stays closed until the page is loaded again.
    }
    for (const listener of listeners) listener()
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}
