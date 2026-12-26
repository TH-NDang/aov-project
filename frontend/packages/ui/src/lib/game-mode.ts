import { localeText } from "./locale-text.ts"

/** How the Wiki reads a game mode's recorded facts, shared so Admin shows a mode the same way before it is published. */
export type ModeGroup = "PVP" | "ENTERTAINMENT"

interface Duration {
  minMinutes?: number | null
  maxMinutes?: number | null
}

/**
 * The words of a mode, its guide or its map in other languages: by the Vietnamese text, then by locale (ADR-086). Under
 * vi-VN stands how the Wiki says a text of the game (ADR-090). A text that is changed has none until it is written again.
 */
export type ModeTranslations = Record<string, Record<string, string>>

/** The game's two groups of modes, in Vietnamese and in English. */
export const MODE_GROUP_NAMES: Record<ModeGroup, readonly [string, string]> = {
  PVP: ["PVP", "PVP"],
  ENTERTAINMENT: ["Chế độ giải trí", "Casual modes"],
}

/** A length range in minutes, or one number when both ends are the same; null when no length is recorded. */
export function modeDurationText(duration?: Duration | null, locale = "vi-VN") {
  if (!duration?.minMinutes && !duration?.maxMinutes) return null
  const minutes =
    duration.minMinutes && duration.maxMinutes && duration.minMinutes !== duration.maxMinutes
      ? `${duration.minMinutes}–${duration.maxMinutes}`
      : `${duration.minMinutes ?? duration.maxMinutes}`
  return localeText(locale)(`${minutes} phút`, `${minutes} min`)
}

/** What a reader decides a mode by at a glance, its length and its players, as the facts of one short row. */
export function modeMetaFacts(mode: { duration?: Duration | null; playersLabel?: string | null }, locale: string) {
  const duration = modeDurationText(mode.duration, locale)
  return [
    ...(duration ? [{ key: "duration" as const, value: duration }] : []),
    ...(mode.playersLabel ? [{ key: "players" as const, value: mode.playersLabel }] : []),
  ]
}

/** Splits a rule body into paragraphs and bullet lists ("- " lines). */
export function ruleBlocks(body: string | null | undefined) {
  const blocks: ({ kind: "text"; text: string } | { kind: "list"; items: string[] })[] = []
  for (const line of (body ?? "").split("\n")) {
    const text = line.trim()
    if (!text) continue
    if (text.startsWith("- ")) {
      const last = blocks.at(-1)
      if (last?.kind === "list") last.items.push(text.slice(2))
      else blocks.push({ kind: "list", items: [text.slice(2)] })
    } else blocks.push({ kind: "text", text })
  }
  return blocks
}

/**
 * Entries of a mode under the names the game puts them in, such as its groups of rules, in their order; entries without
 * a name form a group named "".
 */
export function namedGroups<T>(entries: readonly T[], nameOf: (entry: T) => string | null | undefined) {
  const groups = new Map<string, T[]>()
  for (const entry of entries) {
    const name = nameOf(entry) ?? ""
    const group = groups.get(name)
    if (group) group.push(entry)
    else groups.set(name, [entry])
  }
  return [...groups].map(([name, entries]) => ({ name, entries }))
}

/** The tiers a mode gives its own entries, such as its enchantments, from the lowest to the highest. */
export const MODE_ITEM_TIERS = ["BASIC", "INTERMEDIATE", "ADVANCED"] as const
export type ModeItemTier = (typeof MODE_ITEM_TIERS)[number]

/** The tiers as the game names them, in Vietnamese and in English. */
export const MODE_ITEM_TIER_NAMES: Record<ModeItemTier, readonly [string, string]> = {
  BASIC: ["Sơ cấp", "Basic"],
  INTERMEDIATE: ["Trung cấp", "Intermediate"],
  ADVANCED: ["Cao cấp", "Advanced"],
}

export type ModeMissingPart = "duration" | "players" | "art" | "summary" | "rules"

/** What the Wiki says it has not recorded for a mode yet, in the order its note names them. */
export function modeMissingParts(
  content: {
    duration?: Duration | null
    playersLabel?: string | null
    summary?: string | null
    rules: readonly unknown[]
  },
  { art, hasGuide }: { art: boolean; hasGuide: boolean },
): ModeMissingPart[] {
  const parts: [ModeMissingPart, boolean][] = [
    ["duration", !modeDurationText(content.duration)],
    ["players", !content.playersLabel],
    ["art", !art],
    ["summary", !content.summary],
    ["rules", !content.rules.length && !hasGuide],
  ]
  return parts.flatMap(([part, missing]) => (missing ? [part] : []))
}
