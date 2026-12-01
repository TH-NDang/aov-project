import { useCallback, useSyncExternalStore } from "react"
import { NO_SKILL_SETTINGS, skillSettingsFrom, type SkillSettings } from "./skill-settings"

const SETTINGS_KEY = "aov-wiki:skill-settings:v1"
const listeners = new Set<() => void>()
let current: SkillSettings | null = null

function read(): SkillSettings {
  try {
    return skillSettingsFrom(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null"))
  } catch {
    return NO_SKILL_SETTINGS
  }
}

function snapshot() {
  current ??= read()
  return current
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // Another tab that changes the setting changes it here too.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== SETTINGS_KEY) return
    current = read()
    listener()
  }
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

/**
 * The reader's skill setting, one for the whole Wiki and kept in the browser: every part that reads it, such as the
 * hero page or a list sorted by cooldown, changes together.
 */
export function useSkillSettings() {
  const settings = useSyncExternalStore(subscribe, snapshot, () => NO_SKILL_SETTINGS)
  const change = useCallback((next: SkillSettings) => {
    current = next
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
    } catch {
      /* The setting still holds on this page when storage is unavailable. */
    }
    for (const listener of listeners) listener()
  }, [])
  return [settings, change] as const
}
