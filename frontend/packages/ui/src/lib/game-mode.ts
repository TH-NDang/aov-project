import { localeText } from "./locale-text.ts"

/** How the Wiki reads a game mode's recorded facts, shared so Admin shows a mode the same way before it is published. */
export type ModeGroup = "PVP" | "ENTERTAINMENT"

interface Duration {
  minMinutes?: number | null
  maxMinutes?: number | null
}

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

/** Rules grouped the way the game groups them, in their order; rules without a group form a group named "". */
export function groupedRules<T extends { group?: string | null }>(rules: readonly T[]) {
  const groups = new Map<string, T[]>()
  for (const rule of rules) {
    const key = rule.group ?? ""
    groups.set(key, [...(groups.get(key) ?? []), rule])
  }
  return [...groups.entries()].map(([group, entries]) => ({ group, rules: entries }))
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
