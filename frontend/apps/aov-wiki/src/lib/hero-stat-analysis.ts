import { formatGameNumber } from "@aov/ui/lib/game-number"
import type { GameplayIconName } from "@aov/ui/components/gameplay-icons"

/** A stat as the hero detail, the stat rules and the stat index all give it. */
export interface StatNumbers {
  statKey: string
  baseValue: number | null
  percentValue?: number | null
  growthPerLevel?: number | null
  unit?: string | null
}

/** What every hero shares for a stat, with the most it reaches in a match. */
export interface SharedStat extends StatNumbers {
  capValue?: number | null
}

/** Another hero of the market, as the stat index lists it. */
export interface StatPeer {
  id: string
  stats: readonly StatNumbers[]
}

/** The highest level a hero reaches in a match. */
export const MAX_HERO_LEVEL = 15

export type StatGroup = "SURVIVAL" | "ATTACK"

interface StatInfo {
  key: string
  group: StatGroup
  vi: string
  en: string
  icon: GameplayIconName
}

/** Every stat the game's attribute screen shows, in the order a reader looks for them, by group. */
export const HERO_STATS: readonly StatInfo[] = [
  { key: "HP", group: "SURVIVAL", vi: "Máu", en: "HP", icon: "heart" },
  { key: "ARMOR", group: "SURVIVAL", vi: "Giáp", en: "Armor", icon: "shield" },
  { key: "MAGIC_DEFENSE", group: "SURVIVAL", vi: "Giáp phép", en: "Magic Defense", icon: "runeShield" },
  { key: "MOVEMENT_SPEED", group: "SURVIVAL", vi: "Tốc chạy", en: "Movement Speed", icon: "boot" },
  { key: "MAX_RESOURCE", group: "SURVIVAL", vi: "Năng lượng", en: "Resource", icon: "mana" },
  { key: "ATTACK_DAMAGE", group: "ATTACK", vi: "Công vật lý", en: "Attack Damage", icon: "sword" },
  { key: "ABILITY_POWER", group: "ATTACK", vi: "Công phép", en: "Ability Power", icon: "orb" },
  { key: "BONUS_ATTACK_SPEED", group: "ATTACK", vi: "Tốc đánh cộng thêm", en: "Bonus Attack Speed", icon: "bolt" },
  { key: "CRITICAL_CHANCE", group: "ATTACK", vi: "Tỷ lệ chí mạng", en: "Critical Chance", icon: "crit" },
  { key: "CRITICAL_DAMAGE", group: "ATTACK", vi: "Sát thương chí mạng", en: "Critical Damage", icon: "critDamage" },
  { key: "ARMOR_PIERCE", group: "ATTACK", vi: "Xuyên giáp", en: "Armor Pierce", icon: "pierce" },
  { key: "MAGIC_PIERCE", group: "ATTACK", vi: "Xuyên giáp phép", en: "Magic Pierce", icon: "pierce" },
  { key: "PHYSICAL_LIFESTEAL", group: "ATTACK", vi: "Hút máu", en: "Lifesteal", icon: "vamp" },
  { key: "MAGIC_LIFESTEAL", group: "ATTACK", vi: "Hút máu phép", en: "Magic Lifesteal", icon: "vamp" },
  { key: "COOLDOWN_REDUCTION", group: "ATTACK", vi: "Giảm hồi chiêu", en: "Cooldown Reduction", icon: "cooldown" },
]

export const heroStatInfo = (key: string) => HERO_STATS.find((stat) => stat.key === key)

/** The hero's own value of a stat, or the one every hero shares when the hero has none of its own. */
export function statOf(
  key: string,
  own: readonly StatNumbers[] | undefined,
  shared: readonly SharedStat[] | undefined,
): StatNumbers | undefined {
  const mine = own?.find((stat) => stat.statKey === key)
  if (mine?.baseValue != null) return mine
  const common = shared?.find((stat) => stat.statKey === key)
  return common?.baseValue != null ? common : undefined
}

/**
 * A stat at a hero level as the game shows it: the level 1 value and its rise for every level after it, rounded down
 * to a whole number (Stuart's 3377 health rising 257.3 a level reads 6979 at level 15, not 6979.2). A stat counted in
 * percent keeps one decimal, as Flowborn's attack speed does.
 */
export function valueAtLevel(stat: StatNumbers, level: number) {
  const base = stat.baseValue ?? 0
  if (!stat.growthPerLevel) return base
  const value = base + stat.growthPerLevel * (Math.min(MAX_HERO_LEVEL, Math.max(1, level)) - 1)
  // A tiny allowance keeps the cut safe from a sum the computer holds a hair under a whole number.
  return stat.unit === "PERCENT" ? Math.round(value * 10) / 10 : Math.floor(value + 1e-6)
}

/** How much a stat has risen at a hero level since level 1, as the game's numbers show it. */
export const riseAtLevel = (stat: StatNumbers, level: number) => valueAtLevel(stat, level) - valueAtLevel(stat, 1)

/** Stats whose percent is the share of damage they block, which the game works out from the value. */
const BLOCKING_STATS = new Set(["ARMOR", "MAGIC_DEFENSE"])

/**
 * The share of damage a value of armor or magic defense blocks, as the game writes it beside the value: value ÷
 * (value + 600), cut to one decimal (130 | 17.8%, 424 | 41.4%, 80 | 11.7%), as checked against the game's attribute
 * screen on 2026-12-21.
 */
export const blockedShare = (value: number) => Math.floor((value / (value + 600)) * 1000 + 1e-6) / 10

/** The percent the game writes beside a stat's value: worked out for armor and magic defense, as recorded otherwise. */
export function statPercent(stat: StatNumbers, value: number) {
  return BLOCKING_STATS.has(stat.statKey) ? blockedShare(value) : stat.percentValue
}

/** Whether any stat rises with the hero's level, so a level is worth choosing. */
export const growsWithLevel = (stats: readonly (StatNumbers | undefined)[]) =>
  stats.some((stat) => !!stat?.growthPerLevel)

/**
 * The stat as the game shows it, such as "150 | 20%", whatever the reader's locale. A percent nobody recorded stays
 * out.
 */
export function statText(stat: { baseValue: number | null; percentValue?: number | null }) {
  const number = stat.baseValue == null ? "" : formatGameNumber(stat.baseValue)
  return stat.percentValue == null ? number : `${number} | ${formatGameNumber(stat.percentValue)}%`
}

/** The rise per hero level, such as "+90/level"; nothing when it is not recorded or the stat does not rise. */
export function statGrowthText(growth: number | null | undefined, perLevel: string) {
  return growth ? `+${formatGameNumber(growth)}/${perLevel}` : undefined
}

/** The value at a hero level as the game shows it: "3360", "133 | 18.1%", or "0%" for a stat counted in percent. */
export function statReading(stat: StatNumbers, level = 1) {
  const value = valueAtLevel(stat, level)
  if (stat.unit === "PERCENT") return `${formatGameNumber(value)}%`
  return statText({ baseValue: value, percentValue: statPercent(stat, value) })
}

/** Where a value sits among the heroes it is compared with; UNUSED is a stat the hero has none of, such as a resource. */
export type StatStanding = "UNUSED" | "SAME" | "LOWEST" | "LOW" | "MIDDLE" | "HIGH" | "HIGHEST"

export interface StatComparison {
  standing: StatStanding
  /** How many heroes are compared, this one included. */
  total: number
  /** 1 for the highest value; heroes with the same value share a place. */
  place: number
  /** How many other heroes have the same value. */
  tied: number
  min: number
  max: number
  median: number
  /** Where the value sits between the lowest and the highest, from 0 to 1. */
  position: number
}

/** Fewer heroes than this say little about where a value stands. */
const FEWEST = 5

/** Stats a hero at nothing does not use at all: such heroes stay out of the comparison. */
const UNUSED_AT_NOTHING = new Set(["MAX_RESOURCE"])

/** A stat the hero does not use; there is nothing to place, so every number is nothing. */
const UNUSED: StatComparison = {
  standing: "UNUSED",
  total: 0,
  place: 0,
  tied: 0,
  min: 0,
  max: 0,
  median: 0,
  position: 0,
}

/**
 * Places the hero's value of a stat among other heroes' values at the same level. A peer without a value of its own
 * counts with the value every hero shares. Nothing comes back for too few heroes; when every hero has the same value
 * the standing says so.
 */
export function compareStat(
  key: string,
  own: StatNumbers | undefined,
  peers: readonly StatPeer[],
  shared: readonly SharedStat[] | undefined,
  level = 1,
): StatComparison | undefined {
  if (!own || own.baseValue == null) return
  const mine = valueAtLevel(own, level)
  const skipsNothing = UNUSED_AT_NOTHING.has(key)
  if (skipsNothing && mine === 0) return UNUSED
  const values = [
    mine,
    ...peers.flatMap((peer) => {
      const stat = statOf(key, peer.stats, shared)
      const value = stat ? valueAtLevel(stat, level) : undefined
      return value == null || (skipsNothing && value === 0) ? [] : [value]
    }),
  ]
  if (values.length < FEWEST) return
  const sorted = [...values].sort((a, b) => a - b)
  const min = sorted[0]!
  const max = sorted.at(-1)!
  const middle = Math.floor(sorted.length / 2)
  const median = sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
  const place = values.filter((value) => value > mine).length + 1
  const total = values.length
  const position = max === min ? 0.5 : (mine - min) / (max - min)
  const below = values.filter((value) => value < mine).length
  const same = values.filter((value) => value === mine).length
  // The share of heroes this value beats, ties counting half, as the Admin comparison reads it.
  const rank = (below + same / 2) / total
  const standing: StatStanding =
    min === max
      ? "SAME"
      : mine === max
        ? "HIGHEST"
        : mine === min
          ? "LOWEST"
          : rank >= 0.75
            ? "HIGH"
            : rank <= 0.25
              ? "LOW"
              : "MIDDLE"
  return { standing, total, place, tied: same - 1, min, max, median, position }
}

export const STANDING_WORDS: Record<StatStanding, readonly [string, string]> = {
  UNUSED: ["Không dùng", "Not used"],
  SAME: ["Như mọi tướng", "Same for all"],
  LOWEST: ["Thấp nhất", "Lowest"],
  LOW: ["Thấp", "Low"],
  MIDDLE: ["Trung bình", "Average"],
  HIGH: ["Cao", "High"],
  HIGHEST: ["Cao nhất", "Highest"],
}

/** The value written for a comparison's range, in the stat's own unit. */
export function rangeText(value: number, unit: string | null | undefined) {
  const number = formatGameNumber(Math.round(value * 10) / 10)
  return unit === "PERCENT" ? `${number}%` : number
}

/**
 * The stats the hero's overview shows, in its order: health, the damage the hero deals, both defences and speed. A
 * damage stat the hero does not deal is left out, and so is one at nothing.
 */
export function mainStatKeys(roles: readonly string[], valueOf: (key: string) => number | null | undefined) {
  const mage = roles.includes("MAGE")
  const marksman = roles.includes("MARKSMAN")
  return ["HP", "ATTACK_DAMAGE", "ABILITY_POWER", "ARMOR", "MAGIC_DEFENSE", "MOVEMENT_SPEED"].filter((key) => {
    if (key === "ATTACK_DAMAGE" && mage && !marksman) return false
    if (key === "ABILITY_POWER" && !mage && marksman) return false
    const value = valueOf(key)
    if (value == null) return false
    return !((key === "ATTACK_DAMAGE" || key === "ABILITY_POWER") && Number(value) === 0)
  })
}
