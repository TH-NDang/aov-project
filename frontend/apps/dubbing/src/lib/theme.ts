import { useSyncExternalStore } from "react"
import { onForcedDark, settleTheme } from "@aov/ui/lib/forced-dark"

export type Theme = "system" | "light" | "dark"

const KEY = "aov-dubbing-theme"
const system = matchMedia("(prefers-color-scheme: dark)")
const listeners = new Set<() => void>()

let theme: Theme = read()

function read(): Theme {
  try {
    const kept = localStorage.getItem(KEY)
    return kept === "light" || kept === "dark" ? kept : "system"
  } catch {
    return "system"
  }
}

export const isDark = () => theme === "dark" || (theme === "system" && system.matches)

function show() {
  document.documentElement.classList.toggle("dark", isDark())
  listeners.forEach((listener) => listener())
}

export function setTheme(next: Theme) {
  theme = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // A browser that keeps nothing follows the system again on the next visit.
  }
  settleTheme(KEY)
  show()
}

export function startTheme() {
  system.addEventListener("change", show)
  onForcedDark(
    () => !isDark(),
    () => setTheme("dark"),
  )
  show()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useTheme = () => useSyncExternalStore(subscribe, () => theme)
export const useIsDark = () => useSyncExternalStore(subscribe, isDark)
