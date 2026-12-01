/**
 * The reader's own setting for reading skill numbers anywhere in the Wiki: the rank the normal skills and the
 * ultimate are levelled to, and the cooldown reduction from items and arcana. A hero's normal skills have six ranks and
 * its ultimate three, which makes the fifteen levels of a match; the game caps cooldown reduction at 40 percent. One
 * setting serves every page, so a list can later sort or filter heroes by the same numbers the hero page shows.
 */
export interface SkillSettings {
  /** The rank of the normal skills, from 1; null reads every rank. */
  rank: number | null
  /** The rank of the ultimate, from 1; null reads every rank. */
  ultimateRank: number | null
  /** Cooldown reduction in percent, a step of the slider from 0 to the cap. */
  reduction: number
}

export const COOLDOWN_REDUCTION_CAP = 40
export const COOLDOWN_REDUCTION_STEP = 5
/** More ranks than any skill of the game has, so a saved setting from a broken page cannot ask for a silly one. */
const MOST_RANKS = 10

export const NO_SKILL_SETTINGS: SkillSettings = { rank: null, ultimateRank: null, reduction: 0 }

const savedRank = (value: unknown) =>
  Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MOST_RANKS ? (value as number) : null

/** A saved setting, or no setting where the value is not one. */
export function skillSettingsFrom(value: unknown): SkillSettings {
  if (!value || typeof value !== "object") return NO_SKILL_SETTINGS
  const saved = value as Record<string, unknown>
  const reduction =
    Number.isInteger(saved.reduction) &&
    (saved.reduction as number) >= 0 &&
    (saved.reduction as number) <= COOLDOWN_REDUCTION_CAP &&
    (saved.reduction as number) % COOLDOWN_REDUCTION_STEP === 0
      ? (saved.reduction as number)
      : 0
  return { rank: savedRank(saved.rank), ultimateRank: savedRank(saved.ultimateRank), reduction }
}

/** Whether the setting changes anything from reading every rank as the game lists it. */
export const isSettled = (settings: SkillSettings) =>
  settings.rank != null || settings.ultimateRank != null || settings.reduction > 0

/** Which of the reader's ranks a skill levels with: the normal skills' or the ultimate's. */
export type RankKind = "normal" | "ultimate"

/**
 * The ranks a skill reads: the ultimate's in its place of the kit (slot 3, or 4 for a hero with a fourth), the normal
 * skills' in slots 1 and 2. A passive takes no points, so it reads neither and keeps its numbers as the game lists them.
 */
export function rankKind(kind: string, slot: number | null): RankKind | null {
  if (kind === "PASSIVE" || slot == null || slot < 1) return null
  return slot >= 3 ? "ultimate" : "normal"
}

/**
 * The rank a setting reads on a skill of a kind with `ranks` ranks: the chosen one, or the skill's last when it has
 * fewer.
 */
export function settledRank(settings: SkillSettings, ranks: number, kind: RankKind | null): number | null {
  const chosen = kind === "ultimate" ? settings.ultimateRank : kind === "normal" ? settings.rank : null
  if (chosen == null || ranks < 1) return null
  return Math.min(chosen, ranks)
}

/** A cooldown after the reduction, to a tenth of a second as the game writes its numbers. */
export const reducedCooldown = (seconds: number, reduction: number) =>
  Math.round((seconds * (100 - reduction)) / 10) / 10

/**
 * The cooldown to show for the setting: the chosen rank's, or the first and last rank's, each after the reduction.
 * `ranks` are the level table's values; a skill without them may still have its one `cooldown`. Null when neither
 * is known.
 */
export function cooldownReading(
  ranks: readonly number[] | null,
  cooldown: number | null,
  settings: SkillSettings,
  kind: RankKind,
): string | null {
  const values = ranks?.length ? ranks : cooldown != null ? [cooldown] : null
  if (!values) return null
  const rank = settledRank(settings, ranks?.length ?? 0, kind)
  const at = (value: number) => `${reducedCooldown(value, settings.reduction)}s`
  if (rank != null) return at(values[rank - 1]!)
  const first = at(values[0]!)
  const last = at(values.at(-1)!)
  return first === last ? first : `${first} → ${last}`
}

/** The rank a level table's column stands for ("Lv 3" or its Vietnamese form), or null for any other column. */
export function columnRank(label: unknown): number | null {
  const match = /^(?:Lv\.?|Cấp)\s*(\d+)$/i.exec(String(label ?? "").trim())
  return match ? Number(match[1]) : null
}

/** How many ranks a level table's columns give, by the columns that name a rank. */
export const rankCount = (labels: readonly unknown[] | undefined) =>
  (labels ?? []).filter((label) => columnRank(label) != null).length
