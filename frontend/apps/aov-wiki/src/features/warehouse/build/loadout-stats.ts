import type { GameplayIconName } from "@aov/ui/components/gameplay-icons"
import type { ArcanaStat } from "@aov/ui/lib/arcana-totals"
import type { HeroKit } from "@aov/ui/lib/build-fit"
import { formatGameNumber } from "@aov/ui/lib/game-number"
import {
  itemStatDefinitionByCode,
  type ItemEffectGameplay,
  type ItemScalingSource,
  type ItemStatGrantData,
} from "@aov/ui/lib/item-description"
import {
  blockedShare,
  HERO_STATS,
  MAX_HERO_LEVEL,
  statOf,
  valueAtLevel,
  type SharedStat,
  type StatGroup,
  type StatNumbers,
} from "../../../lib/hero-stat-analysis.ts"
import type { EnchantmentGift } from "./enchantment-stats.ts"

/**
 * What a hero's stats read once a build is on: the hero's own at a level, then what the items, the effects that always
 * hold, the enchantments that simply give a stat and the arcana page add. frontend/docs/LUAT-BUILD.md tells the rules
 * in words.
 */

/** What the sums read of an item. */
export interface LoadoutItem {
  code: string
  stats?: readonly { key: string; value: number; unit: string | null }[]
  effects?: readonly ItemEffectGameplay[]
}

/** The hero a build is for: its own stats, and whether its kit grows with ability power more than with attack damage. */
export interface LoadoutHero {
  stats: readonly StatNumbers[]
  magic: boolean
  /** The stats the hero's kit still uses past their cap, by key (`statsPastLimit`). */
  pastLimit?: readonly string[]
}

export interface Loadout {
  level: number
  hero?: LoadoutHero
  /** What every hero shares for a stat, with its cap. */
  rules?: readonly SharedStat[]
  items: readonly (LoadoutItem | null | undefined)[]
  enchantments?: readonly { code: string; gifts: readonly EnchantmentGift[] }[]
  arcana: readonly ArcanaStat[]
}

/** One thing that adds to a stat. A `percent` amount on a stat counted in points raises the whole of it. */
export interface LoadoutSource {
  from: "hero" | "item" | "effect" | "enchantment" | "arcana"
  /** The item, for an item's own stat and for an effect. */
  item?: string
  /** The key of the effect. */
  effect?: string
  enchantment?: string
  /** How many of the item the build holds, when each adds the same. */
  count: number
  amount: number
  percent: boolean
}

export interface LoadoutStat {
  key: string
  group: StatGroup
  vi: string
  en: string
  icon: GameplayIconName
  /** The stat itself is counted in percent. */
  inPercent: boolean
  /** The hero's own value at the level; null without a hero. */
  base: number | null
  value: number
  /** The percent the game writes beside the value: the damage armor blocks, or the share of armor a pierce ignores. */
  percent: number | null
  /** The most the stat reaches in a match, where the game has a limit for it; `value` stops there. */
  limit: number | null
  /** What the build gives past the limit, which does nothing. */
  wasted: number
  sources: LoadoutSource[]
}

/** A stat an effect gives only for a while: after a trigger, or as stacks build up. */
export interface LoadoutMoment {
  item: string
  effect: string
  /** The stat's code in the shared stat list. */
  stat: string
  /** With every stack, for an effect that stacks. */
  amount: number
  percent: boolean
  when: "STACKS" | "TRIGGER"
  stacks: number | null
  seconds: number | null
}

/** The hero stat each item or arcana stat adds to. */
const HERO_STAT_OF: Record<string, string> = {
  "max-health": "HP",
  armor: "ARMOR",
  "magic-defense": "MAGIC_DEFENSE",
  "movement-speed": "MOVEMENT_SPEED",
  "max-mana": "MAX_RESOURCE",
  "physical-attack": "ATTACK_DAMAGE",
  "magic-attack": "ABILITY_POWER",
  "attack-speed": "BONUS_ATTACK_SPEED",
  "critical-chance": "CRITICAL_CHANCE",
  "critical-damage": "CRITICAL_DAMAGE",
  "armor-penetration": "ARMOR_PIERCE",
  "magic-penetration": "MAGIC_PIERCE",
  "physical-lifesteal": "PHYSICAL_LIFESTEAL",
  "magic-lifesteal": "MAGIC_LIFESTEAL",
  "cooldown-reduction": "COOLDOWN_REDUCTION",
}

/** What the shared defaults call a stat that only items give. */
const RULE_OF: Readonly<Record<string, string>> = { tenacity: "TENACITY" }

/** The stats the attribute screen leaves out, which a build can still give. */
const FIGHTING_EXTRAS = new Set(["adaptive-attack", "attack-range"])

/** Stats whose percent is a figure of its own beside the points: "160 | 35%", not 35% more of the 160. */
const APART = new Set(["ARMOR_PIERCE", "MAGIC_PIERCE"])
const BLOCKING = new Set(["ARMOR", "MAGIC_DEFENSE"])

/** One point of an adaptive attack is one of attack damage or two of ability power, as the support stones say. */
const ADAPTIVE = "adaptive-attack"
const ADAPTIVE_MAGIC = 2

/**
 * Effects that hold only at moments their data does not record: after a basic attack (`cuong-bao`), or out of combat
 * (`nhanh-nhay`, `khinh-cong`). Every other passing effect has a duration, a cooldown or stacks to tell it by.
 */
const PASSING_EFFECTS = new Set(["cuong-bao", "nhanh-nhay", "khinh-cong"])

const isPercent = (unit: string | null | undefined) => unit === "%" || unit === "PERCENT"
const tidy = (value: number) => Math.round(value * 1000) / 1000

/** Whether the hero has the stat at all times once the item is bought. */
function alwaysHolds(effect: ItemEffectGameplay, grant: ItemStatGrantData) {
  return (
    effect.activation !== "ACTIVE" &&
    grant.growth !== "STACK" &&
    grant.durationSeconds == null &&
    effect.cooldownSeconds == null &&
    !PASSING_EFFECTS.has(effect.key)
  )
}

/** A grant's own amount at a hero level, before what it takes from other stats. */
function grantAt(grant: ItemStatGrantData, level: number) {
  const from = grant.value ?? 0
  if (grant.growth !== "LEVEL" || grant.maxValue == null) return from
  return from + ((grant.maxValue - from) * (level - 1)) / (MAX_HERO_LEVEL - 1)
}

/** The effects at work: a unique effect counts once however many items carry it, where it gives the most. */
function effectsAtWork(items: readonly LoadoutItem[], level: number) {
  const worked: { item: string; effect: ItemEffectGameplay }[] = []
  for (const item of items) {
    for (const effect of item.effects ?? []) {
      if (!effect.grants?.length) continue
      const at = effect.unique
        ? worked.findIndex((other) => other.effect.unique && other.effect.key === effect.key)
        : -1
      const strength = (of: ItemEffectGameplay) => Math.max(...(of.grants ?? []).map((grant) => grantAt(grant, level)))
      if (at < 0) worked.push({ item: item.code, effect })
      else if (strength(effect) > strength(worked[at]!.effect)) worked[at] = { item: item.code, effect }
    }
  }
  return worked
}

interface Part extends LoadoutSource {
  key: string
  grant?: ItemStatGrantData
  /** The amount is a percent of what the items give of the stat, until the stat is worked out. */
  ofItems?: boolean
}

const sameSource = (a: Part, b: Part) =>
  a.key === b.key &&
  a.from === b.from &&
  a.item === b.item &&
  a.effect === b.effect &&
  a.enchantment === b.enchantment &&
  a.percent === b.percent

/** The stats of the hero with the build on, in the order of the attribute screen; a stat at nothing is left out. */
export function loadoutStats({ level, hero, rules, items, enchantments = [], arcana }: Loadout): LoadoutStat[] {
  const held = items.filter((item): item is LoadoutItem => !!item)
  const parts: Part[] = []
  const add = (stat: string, part: Omit<Part, "key">) => {
    if (stat === ADAPTIVE && hero) {
      const key = hero.magic ? "ABILITY_POWER" : "ATTACK_DAMAGE"
      return parts.push({ ...part, key, amount: part.amount * (hero.magic ? ADAPTIVE_MAGIC : 1) })
    }
    parts.push({ ...part, key: HERO_STAT_OF[stat] ?? stat })
  }

  for (const item of held)
    for (const stat of item.stats ?? [])
      add(stat.key, { from: "item", item: item.code, count: 1, amount: stat.value, percent: isPercent(stat.unit) })
  for (const { item, effect } of effectsAtWork(held, level))
    for (const grant of effect.grants ?? []) {
      if (!alwaysHolds(effect, grant)) continue
      const amount = grantAt(grant, level)
      add(grant.stat, {
        from: "effect",
        item,
        effect: effect.key,
        count: 1,
        amount,
        percent: isPercent(grant.unit),
        grant,
      })
    }
  for (const { code, gifts } of enchantments)
    for (const { stat, amount, percent, ofItems } of gifts)
      add(stat, { from: "enchantment", enchantment: code, count: 1, amount, percent: percent && !ofItems, ofItems })
  for (const stat of arcana)
    add(stat.key, { from: "arcana", count: 1, amount: stat.value, percent: isPercent(stat.unit) })

  const own = (key: string) => (hero ? statOf(key, hero.stats, rules) : undefined)
  const ruleOf = (key: string) => rules?.find((rule) => rule.statKey === (RULE_OF[key] ?? key))
  const inPercent = (key: string) => {
    const unit = (own(key) ?? ruleOf(key))?.unit
    if (unit) return unit === "PERCENT"
    return parts.some((part) => part.key === key) && parts.every((part) => part.key !== key || part.percent)
  }

  // A stat is worked out when it is asked for, since some grow with others: armor with ability power, that with health.
  const known = new Map<string, { base: number; points: number; percent: number; total: number }>()
  function figure(key: string) {
    const ready = known.get(key)
    if (ready) return ready
    const stat = own(key)
    const base = stat ? valueAtLevel(stat, level) : 0
    // Stands while the stat is worked out, so two stats that grow with each other cannot ask in a circle.
    known.set(key, { base, points: 0, percent: 0, total: base })
    let points = 0
    let percent = 0
    for (const part of parts) {
      if (part.key !== key || part.ofItems) continue
      const scaled = (part.grant?.scalings ?? []).reduce(
        (sum, scaling) => sum + scaling.value * (isPercent(scaling.unit) ? sourceOf(scaling.source) / 100 : level),
        part.amount,
      )
      part.amount = Math.min(scaled, part.grant?.cap ?? Infinity)
      if (part.percent && !inPercent(key)) percent += part.amount
      else points += part.amount
    }
    const fromItems = parts.filter((part) => part.key === key && part.item && !part.percent)
    for (const part of parts) {
      if (part.key !== key || !part.ofItems) continue
      part.amount = (part.amount / 100) * fromItems.reduce((sum, { amount }) => sum + amount, 0)
      points += part.amount
    }
    // Without a hero there is nothing for a percent to raise, so it stays a figure of its own.
    const total = APART.has(key) || !hero ? base + points : (base + points) * (1 + percent / 100)
    const result = { base, points, percent, total }
    known.set(key, result)
    return result
  }
  function sourceOf(source: ItemScalingSource): number {
    if (source === "MAX_HEALTH") return figure("HP").total
    if (source === "BONUS_HEALTH") return figure("HP").total - figure("HP").base
    if (source === "PHYSICAL_ATTACK") return figure("ATTACK_DAMAGE").total
    if (source === "BONUS_PHYSICAL_ATTACK") return figure("ATTACK_DAMAGE").total - figure("ATTACK_DAMAGE").base
    if (source === "MAGIC_ATTACK") return figure("ABILITY_POWER").total
    return level
  }

  const extras = [...new Set(parts.map((part) => part.key))].filter((key) => !HERO_STATS.some((s) => s.key === key))
  const listed = [
    ...HERO_STATS,
    ...extras.flatMap((key) => {
      const shared = itemStatDefinitionByCode(key)
      const group: StatGroup = FIGHTING_EXTRAS.has(key) ? "ATTACK" : "SURVIVAL"
      return shared ? [{ key, group, vi: shared.vi, en: shared.en, icon: shared.icon }] : []
    }),
  ]
  const crits = figure("CRITICAL_CHANCE").total > 0
  return listed.flatMap(({ key, group, vi, en, icon }): LoadoutStat[] => {
    const { base, points, percent, total } = figure(key)
    const given = points !== 0 || percent !== 0
    const stat = own(key)
    if (key === "MAX_RESOURCE" && hero) {
      // Only mana grows with the level; energy and the other resources stay as they are whatever the items give.
      if (!stat?.growthPerLevel) return []
    } else if (key === "CRITICAL_DAMAGE" && hero && !crits && !given) return []
    else if (!given && !base) return []
    const units = inPercent(key)
    const limit = (!hero?.pastLimit?.includes(key) && ruleOf(key)?.capValue) || null
    // Without a hero only a stat every hero starts at nothing with can be held to its limit.
    const over = limit !== null && total > limit && (!!hero || units)
    const reached = over ? limit : total
    const value = units ? Math.round(reached * 10) / 10 : Math.floor(reached + 1e-6)
    const beside = APART.has(key) || !hero ? (stat?.percentValue ?? 0) + percent : 0
    const sources: Part[] = []
    if (stat && base) sources.push({ key, from: "hero", count: 1, amount: base, percent: units })
    for (const part of parts) {
      if (part.key !== key || !part.amount) continue
      const same = sources.find(
        (other) => sameSource(other, part) && tidy(other.amount / other.count) === tidy(part.amount),
      )
      if (same) {
        same.count += 1
        same.amount += part.amount
      } else sources.push({ ...part })
    }
    return [
      {
        key,
        group,
        vi,
        en,
        icon,
        inPercent: units,
        base: hero ? base : null,
        value,
        percent: hero && BLOCKING.has(key) ? blockedShare(value) : beside ? Math.round(beside * 10) / 10 : null,
        limit,
        wasted: over ? tidy(total - limit) : 0,
        sources: sources.map(({ from, item, effect, enchantment, count, amount, percent }) => ({
          from,
          item,
          effect,
          enchantment,
          count,
          amount: tidy(amount),
          percent,
        })),
      },
    ]
  })
}

/**
 * The stats the build's effects give only for a while, which the sums above leave out. What an active gives is not
 * among them: the page lists the active items apart, each with its whole effect.
 */
export function loadoutMoments(items: readonly (LoadoutItem | null | undefined)[], level: number): LoadoutMoment[] {
  const held = items.filter((item): item is LoadoutItem => !!item)
  const seen = new Set<string>()
  return effectsAtWork(held, level).flatMap(({ item, effect }) =>
    (effect.grants ?? []).flatMap((grant): LoadoutMoment[] => {
      if (effect.activation === "ACTIVE" || alwaysHolds(effect, grant)) return []
      const id = `${item}|${effect.key}|${grant.stat}`
      if (seen.has(id)) return []
      seen.add(id)
      const stacks = grant.growth === "STACK" ? (effect.maxStacks ?? null) : null
      return [
        {
          item,
          effect: effect.key,
          stat: grant.stat,
          amount: tidy((grant.maxValue ?? grant.value ?? 0) * (stacks ?? 1)),
          percent: isPercent(grant.unit),
          when: stacks ? "STACKS" : "TRIGGER",
          stacks,
          seconds: grant.durationSeconds ?? null,
        },
      ]
    }),
  )
}

/** A stat of one part of a build: what the part adds to it in all, and beside it what it raises it by. */
export interface LoadoutShare extends Pick<LoadoutStat, "key" | "vi" | "en" | "icon" | "inPercent"> {
  amount: number
  percent: number
}

/** What one part of the build adds up to, such as its items with their effects, in the order of the stats. */
export function loadoutShares(stats: readonly LoadoutStat[], from: readonly LoadoutSource["from"][]): LoadoutShare[] {
  return stats.flatMap(({ key, vi, en, icon, inPercent, sources }) => {
    const own = sources.filter((source) => from.includes(source.from))
    const sum = (percent: boolean) =>
      tidy(own.reduce((total, source) => (source.percent === percent ? total + source.amount : total), 0))
    const amount = sum(inPercent)
    const percent = inPercent ? 0 : sum(true)
    return amount || percent ? [{ key, vi, en, icon, inPercent, amount, percent }] : []
  })
}

/** Whether a kit's skills grow with ability power more than with attack damage; a mage's do when they are even. */
export function growsWithMagic(kit: Pick<HeroKit, "attackScaling" | "magicScaling" | "roles"> | undefined) {
  if (!kit) return false
  const lead = kit.magicScaling.length - kit.attackScaling.length
  return lead > 0 || (lead === 0 && kit.roles.includes("MAGE"))
}

/**
 * How each stat changes from one build to another, by its key; a stat that stays as it was is left out. One that only
 * one of them lists, such as critical damage beside the first critical chance, stands at the hero's own in the other.
 */
export function loadoutChanges(before: readonly LoadoutStat[], after: readonly LoadoutStat[]) {
  const changes = new Map<string, { value: number; percent: number }>()
  for (const key of new Set([...before, ...after].map((stat) => stat.key))) {
    const was = before.find((stat) => stat.key === key)
    const now = after.find((stat) => stat.key === key)
    const own = (now ?? was)?.base ?? 0
    const value = tidy((now?.value ?? own) - (was?.value ?? own))
    const percent = tidy((now?.percent ?? 0) - (was?.percent ?? 0))
    if (value || percent) changes.set(key, { value, percent })
  }
  return changes
}

/** An amount added or taken, such as "+60", "+5%" or "−10%". */
export const signedAmount = (value: number, percent: boolean) =>
  `${value < 0 ? "−" : "+"}${formatGameNumber(Math.abs(Math.round(value * 10) / 10))}${percent ? "%" : ""}`

/** A figure of a stat with its unit, such as "800" or "40%". */
export const statAmount = (value: number, percent: boolean) =>
  `${formatGameNumber(Math.round(value * 10) / 10)}${percent ? "%" : ""}`

/** The value as the game's attribute screen writes it, "441 | 42.3%"; without a hero, what the build adds to it. */
export function loadoutReading(stat: LoadoutStat) {
  if (stat.base === null) {
    const added = [
      stat.value !== 0 && signedAmount(stat.value, stat.inPercent),
      stat.percent !== null && signedAmount(stat.percent, true),
    ]
    return added.filter(Boolean).join(" ")
  }
  const value = statAmount(stat.value, stat.inPercent)
  return stat.percent === null ? value : `${value} | ${formatGameNumber(stat.percent)}%`
}
