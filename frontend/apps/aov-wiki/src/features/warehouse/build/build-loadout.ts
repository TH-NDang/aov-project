import { arcanaPageTotals, type ArcanaStat } from "@aov/ui/lib/arcana-totals"
import { readArcanaPage, statsOf, type PageArcana } from "./arcana-page-model.ts"
import { readBuildSet } from "./build-model.ts"
import { enchantmentGifts, type EnchantmentGift } from "./enchantment-stats.ts"
import { statAmount, type LoadoutItem, type LoadoutStat } from "./loadout-stats.ts"

/**
 * What the sums of a build read of the parts its address keeps (loadout-stats.ts), for the page and for the share
 * service, which draws the same stats without React.
 */

/** An item as either of them has it: what the sums need of its content. */
type ItemContent = Pick<LoadoutItem, "stats" | "effects">

export const loadoutItems = (
  codes: readonly (string | null)[],
  contentOf: (code: string) => ItemContent | undefined,
): (LoadoutItem | null)[] =>
  codes.map((code) => {
    const content = code ? contentOf(code) : undefined
    return code && content ? { code, stats: content.stats, effects: content.effects } : null
  })

/** The stats the enchantments of `set=` simply give, read from their text. */
export function loadoutEnchantments(
  set: string | null,
  textOf: (code: string) => string | null | undefined,
): { code: string; gifts: EnchantmentGift[] }[] {
  return readBuildSet(set, (code) => textOf(code) !== undefined).flatMap((code) =>
    code ? [{ code, gifts: enchantmentGifts(code, textOf(code)) }] : [],
  )
}

/** What the arcana page of `slots=` adds up to. */
export const loadoutArcana = (slots: string | null, arcana: readonly PageArcana[]): ArcanaStat[] =>
  arcanaPageTotals(readArcanaPage(slots, arcana), statsOf(arcana))

/** What goes with each of the two attacks a build relies on. */
const PHYSICAL = { attack: "ATTACK_DAMAGE", pierce: "ARMOR_PIERCE", lifesteal: "PHYSICAL_LIFESTEAL" }
const MAGIC = { attack: "ABILITY_POWER", pierce: "MAGIC_PIERCE", lifesteal: "MAGIC_LIFESTEAL" }

/**
 * The few stats a picture has room for: the hero's health and the attack the build relies on, then what the build adds
 * to, and what is left of the room for how the hero holds up.
 */
export function mainStats(stats: readonly LoadoutStat[], most: number): LoadoutStat[] {
  const find = (key: string) => stats.find((stat) => stat.key === key)
  const { attack, pierce, lifesteal } =
    (find(MAGIC.attack)?.value ?? 0) > (find(PHYSICAL.attack)?.value ?? 0) ? MAGIC : PHYSICAL
  const added = [
    ...["BONUS_ATTACK_SPEED", "CRITICAL_CHANCE", pierce, "COOLDOWN_REDUCTION"],
    ...["ARMOR", "MAGIC_DEFENSE", lifesteal, "MOVEMENT_SPEED"],
  ].filter((key) => find(key)?.sources.some((source) => source.from !== "hero"))
  return [...new Set(["HP", attack, ...added, "ARMOR", "MAGIC_DEFENSE"])]
    .flatMap((key) => find(key) ?? [])
    .slice(0, most)
}

/** A main stat's figure; a pierce that is only a percent has no points to show. */
export const mainStatReading = ({ value, percent, inPercent }: LoadoutStat) =>
  value || percent === null ? statAmount(value, inPercent) : statAmount(percent, true)
