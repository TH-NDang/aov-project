import { localeText } from "./locale-text.ts"

/** How the Wiki reads a game mode's recorded facts, shared so Admin shows a mode the same way before it is published. */
export type ModeGroup = "PVP" | "ENTERTAINMENT"
export type ModeAvailabilityStatus = "ALWAYS_OPEN" | "LIMITED" | "SPECIAL" | "CLOSED" | "LOCKED" | "UNKNOWN"
export type ModeTone = "open" | "closed" | "unknown"

interface Availability {
  status: ModeAvailabilityStatus | null
  gameLabel?: string | null
  startsOn?: string | null
  endsOn?: string | null
}

interface Duration {
  minMinutes?: number | null
  maxMinutes?: number | null
}

/** The game's two groups of modes, in Vietnamese and in English. */
export const MODE_GROUP_NAMES: Record<ModeGroup, readonly [string, string]> = {
  PVP: ["PVP", "PVP"],
  ENTERTAINMENT: ["Chế độ giải trí", "Casual modes"],
}

/** A mode that can be played now reads green; one that cannot, or whose schedule is not recorded, stays muted. */
export const MODE_AVAILABILITY: Record<ModeAvailabilityStatus, { label: string; english: string; tone: ModeTone }> = {
  ALWAYS_OPEN: { label: "Đang mở", english: "Open", tone: "open" },
  LIMITED: { label: "Mở có thời hạn", english: "Limited-time", tone: "open" },
  SPECIAL: { label: "Mở đặc biệt", english: "Special opening", tone: "open" },
  CLOSED: { label: "Tạm đóng", english: "Temporarily closed", tone: "closed" },
  LOCKED: { label: "Chưa mở khóa", english: "Locked", tone: "closed" },
  UNKNOWN: { label: "Chưa rõ lịch mở", english: "Schedule unknown", tone: "unknown" },
}

/** The availability's entry; a missing or unknown status reads as an unrecorded schedule. */
export const modeAvailability = (availability: Availability) =>
  (availability.status && MODE_AVAILABILITY[availability.status]) || MODE_AVAILABILITY.UNKNOWN

export function isModeOpen(availability?: Availability | null) {
  return !!availability && modeAvailability(availability).tone === "open"
}

/** Closed or locked in the game. An unrecorded schedule is not a closed mode. */
export function isModeClosed(availability?: Availability | null) {
  return !!availability && modeAvailability(availability).tone === "closed"
}

/** Whether the game's schedule for the mode has been recorded at all. */
export function hasModeSchedule(availability?: Availability | null) {
  return !!availability && modeAvailability(availability).tone !== "unknown"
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

export type ModeMissingPart = "duration" | "players" | "schedule" | "art" | "summary" | "rules"

/** What the Wiki says it has not recorded for a mode yet, in the order its note names them. */
export function modeMissingParts(
  content: {
    duration?: Duration | null
    playersLabel?: string | null
    availability?: Availability | null
    summary?: string | null
    rules: readonly unknown[]
  },
  { art, hasGuide }: { art: boolean; hasGuide: boolean },
): ModeMissingPart[] {
  const parts: [ModeMissingPart, boolean][] = [
    ["duration", !modeDurationText(content.duration)],
    ["players", !content.playersLabel],
    ["schedule", !hasModeSchedule(content.availability)],
    ["art", !art],
    ["summary", !content.summary],
    ["rules", !content.rules.length && !hasGuide],
  ]
  return parts.flatMap(([part, missing]) => (missing ? [part] : []))
}
