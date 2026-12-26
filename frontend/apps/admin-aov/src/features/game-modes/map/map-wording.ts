import type { ModeTranslations } from "@aov/ui/lib/game-mode"

/** Stands beside a text for how the Wiki says it in Vietnamese (ADR-090); the other locales translate it. */
const VIETNAMESE = "vi-VN"

export const wordingOf = (translations: ModeTranslations | undefined, text: string) =>
  translations?.[text.trim()]?.[VIETNAMESE] ?? ""

/** The words of a map with one wording set, or taken away when it is empty. */
export function withWording(translations: ModeTranslations | undefined, text: string, wording: string) {
  const key = text.trim()
  const words = { ...translations?.[key] }
  if (wording.trim()) words[VIETNAMESE] = wording
  else delete words[VIETNAMESE]
  const all = { ...translations, [key]: words }
  if (!Object.keys(words).length) delete all[key]
  return all
}
