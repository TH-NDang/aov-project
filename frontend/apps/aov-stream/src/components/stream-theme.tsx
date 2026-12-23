import { useEffect, useState } from "react"
import { settleTheme } from "@aov/ui/lib/forced-dark"

type Theme = "light" | "dark"

/** `public/theme-init.js` applies a stored choice before the first paint; without one the system preference decides. */
const STORAGE_KEY = "aov-stream-theme"
const systemDark = () => window.matchMedia("(prefers-color-scheme: dark)")

export function appliedTheme(): Theme {
  const chosen = document.documentElement.dataset.theme
  if (chosen === "light" || chosen === "dark") return chosen
  return systemDark().matches ? "dark" : "light"
}

function paintBrowserChrome(theme: Theme) {
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#101012" : "#f6f6f7")
}

/** Shows a theme and keeps it as the reader's choice; every `useStreamTheme` on the page follows. */
export function setStreamTheme(next: Theme) {
  document.documentElement.dataset.theme = next
  settleTheme(STORAGE_KEY)
  try {
    localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // Private browsing may refuse storage; the choice then lasts for this page only.
  }
  paintBrowserChrome(next)
  window.dispatchEvent(new Event("aov-theme-change"))
}

export function useStreamTheme() {
  const [theme, updateTheme] = useState(appliedTheme)

  useEffect(() => {
    paintBrowserChrome(theme)
  }, [theme])

  useEffect(() => {
    const media = systemDark()
    const follow = () => updateTheme(appliedTheme())
    media.addEventListener("change", follow)
    window.addEventListener("aov-theme-change", follow)
    return () => {
      media.removeEventListener("change", follow)
      window.removeEventListener("aov-theme-change", follow)
    }
  }, [])

  return { theme, setTheme: setStreamTheme }
}
