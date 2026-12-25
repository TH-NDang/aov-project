/**
 * Soft warnings for a build that does not suit its hero (ADR-054), the same in every place a build is entered: Admin's
 * recommended builds, the match recorder and the Wiki's Build page. They never refuse a build; they say why an item,
 * an arcana or the spell looks out of place so whoever enters it can check, and can be waved away.
 *
 * What a hero deals comes from its kit (`/hero-kits`): which skills grow with attack damage or ability power and which
 * deal physical or magic damage. An item is out of place when none of its damage stats serve that kit and it gives
 * more damage than defense; critical chance serves only a hero that is not a tank and whose skills grow with attack
 * damage more than with ability power. Supports may go magic whatever their kit. Items bought for their effect, such
 * as an invulnerability active, are never judged by their stats. frontend/docs/LUAT-BUILD.md tells the rules in words.
 */
import { localeText } from "@aov/ui/lib/locale-text"
import { itemStatDefinitionByCode, type ItemEffectGameplay } from "@aov/ui/lib/item-description"
import type { WarehouseStat } from "@aov/ui/lib/warehouse-content"

/** What a hero's skills deal, as the public `/hero-kits` index gives it: skill keys per fact. */
export interface HeroKit {
  id: string
  code: string
  roles: string[]
  attackScaling: string[]
  magicScaling: string[]
  physicalDamage: string[]
  magicDamage: string[]
  trueDamage: string[]
}

export interface HeroKitIndex {
  region: string
  heroes: HeroKit[]
}

/** What the rules read of an item: its shop group, fixed stats and the stats its effects grant. */
export interface FitItem {
  tier?: number | null
  categoryCode?: string | null
  stats?: readonly WarehouseStat[]
  effects?: readonly ItemEffectGameplay[]
}

export interface FitArcana {
  stats?: readonly WarehouseStat[]
}

/** The spell that goes with a jungle item. */
export const JUNGLE_SPELL = "trung-tri"

/** How many times one item may be held before it looks like a mistake. */
export const REPEATED_ITEM_LIMIT = 3

/**
 * Items bought for what they do, not for their stats, by heroes of every kind: an invulnerability active, a death
 * immunity passive. Tournament players buy them on more than 40 heroes each (data of 2026-12-11).
 */
export const BOUGHT_FOR_EFFECT = ["qua-cau-bang-suong", "liem-doat-menh"] as const

const JUNGLE_GROUP = "di-rung"
const BOOTS_GROUP = "toc-chay"
const SUPPORT_GROUP = "phu-tro"

/**
 * About what one full item gives of each stat, so stats of different kinds can be compared: 100 attack damage weighs
 * as much as 180 ability power or 1000 health.
 */
const STAT_WEIGHT: Record<string, number> = {
  "physical-attack": 100,
  "magic-attack": 180,
  "critical-chance": 20,
  "critical-damage": 40,
  "armor-penetration": 60,
  "magic-penetration": 75,
  "physical-lifesteal": 15,
  "magic-lifesteal": 15,
  "attack-speed": 30,
  "max-health": 1000,
  armor: 200,
  "magic-defense": 200,
  "cooldown-reduction": 10,
  "movement-speed": 7,
}

const CRIT_STATS = ["critical-chance", "critical-damage"]
const DAMAGE_STATS = [
  "physical-attack",
  "magic-attack",
  "armor-penetration",
  "magic-penetration",
  "physical-lifesteal",
  "magic-lifesteal",
  ...CRIT_STATS,
]
const DEFENSE_STATS = ["max-health", "armor", "magic-defense"]

/** Why a damage stat does not serve the hero, which the warning words. */
export type FitReason =
  "TANK_CRIT" | "MAGIC_HERO" | "NO_ATTACK_SCALING" | "NO_MAGIC_SCALING" | "NO_PHYSICAL" | "NO_MAGIC"

export type BuildFitWarning =
  | { kind: "REPEATED"; key: string; code: string; count: number }
  | { kind: "ITEM" | "ARCANA"; key: string; code: string; stat: string; reason: FitReason }
  | { kind: "JUNGLE_SPELL" | "SPELL_JUNGLE" | "JUNGLE_SUPPORT"; key: string; codes: string[] }

export interface BuildFitInput {
  kit: HeroKit | null | undefined
  /** Item codes in slot order; empty slots may be null. */
  items: readonly (string | null | undefined)[]
  itemOf: (code: string) => FitItem | undefined
  arcana?: readonly { code: string | null | undefined }[]
  arcanaOf?: (code: string) => FitArcana | undefined
  /** Left out where builds carry no spell, so no spell rule runs. */
  spellCode?: string | null
}

const tank = (kit: HeroKit) =>
  kit.roles.includes("TANK") && !kit.roles.some((role) => role === "MARKSMAN" || role === "ASSASSIN")
const support = (kit: HeroKit) => kit.roles.includes("SUPPORT")
const magicHero = (kit: HeroKit) => kit.roles.includes("MAGE") && kit.magicScaling.length > kit.attackScaling.length
const physical = (kit: HeroKit) => kit.attackScaling.length > 0 || kit.physicalDamage.length > 0
const magic = (kit: HeroKit) => kit.magicScaling.length > 0 || kit.magicDamage.length > 0

/** Why the hero gets nothing from a damage stat, or null when the stat serves it. */
export function statMisfit(kit: HeroKit, stat: string): FitReason | null {
  if (CRIT_STATS.includes(stat)) {
    if (tank(kit)) return "TANK_CRIT"
    if (magicHero(kit)) return "MAGIC_HERO"
    return kit.attackScaling.length ? null : "NO_ATTACK_SCALING"
  }
  if (stat === "physical-attack") return kit.attackScaling.length ? null : "NO_ATTACK_SCALING"
  if (stat === "magic-attack") return kit.magicScaling.length || support(kit) ? null : "NO_MAGIC_SCALING"
  if (stat === "armor-penetration" || stat === "physical-lifesteal") return physical(kit) ? null : "NO_PHYSICAL"
  if (stat === "magic-penetration" || stat === "magic-lifesteal") return magic(kit) || support(kit) ? null : "NO_MAGIC"
  return null
}

/**
 * Whether an item is a finished one, judged on its own: a tier III item or a pair of boots. Lower tiers are parts bought
 * on the way to a finished item, such as a long sword on the way to a jungle item.
 */
export const finishedItem = (item: FitItem) =>
  item.tier == null || item.tier >= 3 || (item.categoryCode === BOOTS_GROUP && item.tier >= 2)

/** An item's stats with what its effects grant for good, weighed so kinds compare. */
function itemWeights(item: FitItem) {
  const values = new Map<string, number>()
  const add = (stat: string, value: number | null | undefined) => {
    const code = itemStatDefinitionByCode(stat)?.code ?? stat
    if (value && STAT_WEIGHT[code]) values.set(code, (values.get(code) ?? 0) + value / STAT_WEIGHT[code])
  }
  item.stats?.forEach((stat) => add(stat.key, stat.value))
  for (const effect of item.effects ?? []) {
    if (effect.maxStacks) continue
    for (const grant of effect.grants ?? [])
      if (!grant.durationSeconds && grant.growth !== "STACK") add(grant.stat, grant.value)
  }
  return values
}

const sum = (values: Map<string, number>, stats: readonly string[]) =>
  stats.reduce((total, stat) => total + (values.get(stat) ?? 0), 0)

/** The heaviest of the given stats, or null when the item has none of them. */
function heaviest(values: Map<string, number>, stats: readonly string[]) {
  return stats.filter((stat) => values.has(stat)).sort((a, b) => values.get(b)! - values.get(a)!)[0] ?? null
}

/**
 * Why an item does not suit the hero, or null. Critical chance is judged on its own, as a tank or mage gains nothing
 * from it even on an item that also gives what they use; any other damage stat only when none of the item's damage
 * stats serve the hero and the item gives more damage than defense.
 */
export function itemMisfit(kit: HeroKit, code: string, item: FitItem) {
  if (!finishedItem(item) || BOUGHT_FOR_EFFECT.some((effect) => effect === code)) return null
  const values = itemWeights(item)
  if (values.has("critical-chance")) {
    const reason = statMisfit(kit, "critical-chance")
    if (reason) return { stat: "critical-chance", reason }
  }
  const damage = DAMAGE_STATS.filter((stat) => !CRIT_STATS.includes(stat) && values.has(stat))
  if (!damage.length || damage.some((stat) => !statMisfit(kit, stat))) return null
  if (sum(values, DEFENSE_STATS) >= sum(values, damage)) return null
  const stat = heaviest(values, damage)!
  return { stat, reason: statMisfit(kit, stat)! }
}

/**
 * Why an arcana does not suit the hero, or null: only its main stat counts, so a red arcana of attack speed with some
 * critical chance suits a mage who wants the speed.
 */
export function arcanaMisfit(kit: HeroKit, arcana: FitArcana) {
  const values = itemWeights({ stats: arcana.stats })
  const main = heaviest(values, [...values.keys()])
  const reason = main ? statMisfit(kit, main) : null
  return main && reason ? { stat: main, reason } : null
}

/** Every warning for a build, items first in slot order, then arcana, then the spell. */
export function buildFitWarnings(input: BuildFitInput): BuildFitWarning[] {
  const { kit, itemOf } = input
  const codes = input.items.filter((code): code is string => !!code)
  const warnings: BuildFitWarning[] = []

  const counts = new Map<string, number>()
  codes.forEach((code) => counts.set(code, (counts.get(code) ?? 0) + 1))
  for (const [code, count] of counts) {
    if (count >= REPEATED_ITEM_LIMIT) warnings.push({ kind: "REPEATED", key: `REPEATED:${code}`, code, count })
  }

  if (kit) {
    for (const code of counts.keys()) {
      const item = itemOf(code)
      const misfit = item && itemMisfit(kit, code, item)
      if (misfit) warnings.push({ kind: "ITEM", key: `ITEM:${code}`, code, ...misfit })
    }
    const seen = new Set<string>()
    for (const entry of input.arcana ?? []) {
      const code = entry.code
      if (!code || seen.has(code)) continue
      seen.add(code)
      const arcana = input.arcanaOf?.(code)
      const misfit = arcana && arcanaMisfit(kit, arcana)
      if (misfit) warnings.push({ kind: "ARCANA", key: `ARCANA:${code}`, code, ...misfit })
    }
  }

  const jungle = codes.filter((code) => itemOf(code)?.categoryCode === JUNGLE_GROUP)
  const supportItems = codes.filter((code) => itemOf(code)?.categoryCode === SUPPORT_GROUP)
  if (jungle.length && supportItems.length) {
    const both = [...jungle, ...supportItems]
    warnings.push({ kind: "JUNGLE_SUPPORT", key: `JUNGLE_SUPPORT:${both.join("+")}`, codes: both })
  }
  if (input.spellCode !== undefined) {
    if (jungle.length && input.spellCode && input.spellCode !== JUNGLE_SPELL)
      warnings.push({ kind: "JUNGLE_SPELL", key: `JUNGLE_SPELL:${input.spellCode}`, codes: jungle })
    if (input.spellCode === JUNGLE_SPELL && !jungle.length && codes.length >= input.items.length && codes.length >= 6)
      warnings.push({ kind: "SPELL_JUNGLE", key: "SPELL_JUNGLE", codes: [] })
  }
  return warnings
}

/** The item codes a warning points at, to mark their slots. */
export function warnedItems(warnings: readonly BuildFitWarning[]) {
  const codes = new Set<string>()
  for (const warning of warnings) {
    if (warning.kind === "REPEATED" || warning.kind === "ITEM") codes.add(warning.code)
    else if (warning.kind === "JUNGLE_SUPPORT") warning.codes.forEach((code) => codes.add(code))
  }
  return codes
}

export interface FitNames {
  hero: string
  item: (code: string) => string
  arcana: (code: string) => string
}

function statName(stat: string, locale: string) {
  const definition = itemStatDefinitionByCode(stat)
  return definition ? localeText(locale)(definition.vi, definition.en) : stat
}

const REASONS: Record<FitReason, (hero: string) => { vi: string; en: string }> = {
  TANK_CRIT: () => ({ vi: "ít tác dụng với đỡ đòn", en: "does little for a tank" }),
  MAGIC_HERO: (hero) => ({
    vi: `chiêu của ${hero} tăng theo Công phép`,
    en: `${hero}'s skills grow with Ability Power`,
  }),
  NO_ATTACK_SCALING: (hero) => ({
    vi: `chiêu của ${hero} không tăng theo Công vật lý`,
    en: `no skill of ${hero} grows with Attack Damage`,
  }),
  NO_MAGIC_SCALING: (hero) => ({
    vi: `chiêu của ${hero} không tăng theo Công phép`,
    en: `no skill of ${hero} grows with Ability Power`,
  }),
  NO_PHYSICAL: (hero) => ({ vi: `${hero} không gây sát thương vật lý`, en: `${hero} deals no physical damage` }),
  NO_MAGIC: (hero) => ({ vi: `${hero} không gây sát thương phép`, en: `${hero} deals no magic damage` }),
}

const SPELL_TEXTS = {
  JUNGLE_SPELL: { vi: "Có trang bị đi rừng nhưng phụ trợ không phải Trừng trị.", en: "A jungle item without Punish." },
  SPELL_JUNGLE: { vi: "Có Trừng trị nhưng thiếu trang bị đi rừng.", en: "Punish without a jungle item." },
  JUNGLE_SUPPORT: { vi: "Có cả trang bị đi rừng lẫn trợ thủ.", en: "Both a jungle and a support item." },
}

/** The warning in one short sentence, in the language of `locale`. */
export function buildFitText(warning: BuildFitWarning, names: FitNames, locale = "vi-VN"): string {
  const text = localeText(locale)
  const pick = (words: { vi: string; en: string }) => text(words.vi, words.en)
  switch (warning.kind) {
    case "REPEATED": {
      const { count } = warning
      const item = names.item(warning.code)
      return pick({
        vi: `${count} món ${item}: lặp từ ${REPEATED_ITEM_LIMIT} lần là bất thường.`,
        en: `${count} × ${item}: an item held ${count} times is unusual.`,
      })
    }
    case "ITEM":
    case "ARCANA": {
      const name = warning.kind === "ITEM" ? names.item(warning.code) : names.arcana(warning.code)
      const stat = statName(warning.stat, locale)
      const reason = pick(REASONS[warning.reason](names.hero))
      // An arcana is often named after its stat already, so the stat is not said twice.
      if (name.toLocaleLowerCase().includes(stat.toLocaleLowerCase())) return `${name}: ${reason}.`
      return pick({ vi: `${name} cho ${stat}, ${reason}.`, en: `${name} gives ${stat}, ${reason}.` })
    }
    default:
      return pick(SPELL_TEXTS[warning.kind])
  }
}
