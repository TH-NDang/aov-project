import { useSyncExternalStore } from "react"
import { hasPhrases } from "@aov/ui/lib/phrasebook"
import type { WikiLocale } from "@aov/ui/lib/wiki-routes"
import { loadPhrases, needsPhrases } from "../locales/index.ts"

/** Languages whose words could not be loaded: their pages show the English ones instead of nothing. */
const failed = new Set<WikiLocale>()
const listeners = new Set<() => void>()
const reading = new Map<WikiLocale, Promise<void>>()

const isReady = (locale: WikiLocale) => !needsPhrases(locale) || hasPhrases(locale) || failed.has(locale)

/** Loads the interface words of a language once; Vietnamese and English are in the code and need none. */
export function preparePhrases(locale: WikiLocale) {
  if (isReady(locale)) return Promise.resolve()
  const started = reading.get(locale)
  if (started) return started
  const next = loadPhrases(locale)
    .catch(() => void failed.add(locale))
    .finally(() => {
      reading.delete(locale)
      listeners.forEach((listener) => listener())
    })
  reading.set(locale, next)
  return next
}

/** Whether a page can be written in a language; asks for its words when they are not there yet. */
export function usePhrasesReady(locale: WikiLocale) {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      void preparePhrases(locale)
      return () => listeners.delete(listener)
    },
    () => isReady(locale),
  )
}
