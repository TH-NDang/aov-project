import { itemEffectFacts, itemReaderContent } from "@aov/ui/lib/item-description"
import { spellEffectLines } from "@aov/ui/lib/spell-text"
import { warehouseText } from "@aov/ui/lib/warehouse-content"
import type { WarehouseEnchantment, WarehouseItem } from "../use-item-catalog"

/** How an effect comes to work: the player presses it, it works by itself, or it changes the talent. */
export type EffectUse = "ACTIVE" | "PASSIVE" | "TALENT_UPGRADE"

/** An effect a part of the build brings, with its cooldown apart from its text, which then leaves it out. */
export interface BuildEffect {
  use: EffectUse
  /** Some effects have no name in the game. */
  name: string | null
  /** The first and the last cooldown, for one that grows with each use; none for an effect always at hand. */
  seconds: readonly number[]
  text: string
  /** What a unique effect goes by: however many items carry it, only the strongest works. */
  unique?: string
  /** The most a unique effect adds to a stat, which tells the strongest. */
  amount?: number
}

/** The text without its sentence on the cooldown, which a cooldown that grows writes as "100–310 seconds". */
function withoutCooldown(text: string, first: number | null, last: number | null = null) {
  const written = last === null ? text : text.replace(new RegExp(`${first}\\s*[–-]\\s*${last}`), `${first}`)
  return spellEffectLines(written, { cooldownSeconds: first }).join(" ")
}

/** The effects of an item, each in the game's own words. */
export function itemEffects(entry: WarehouseItem, locale: string): BuildEffect[] {
  const reader = itemReaderContent(entry.content, warehouseText(entry.content.translations, locale), locale)
  return reader.passives.map(({ name, text, active, gameplay }) => {
    const written = itemEffectFacts(text).cooldownSeconds
    const seconds = gameplay?.cooldownSeconds ?? (written === null ? null : Number(written))
    const kept = withoutCooldown(text, seconds)
    const amounts = (gameplay?.grants ?? []).map((grant) => grant.maxValue ?? grant.value ?? 0)
    return {
      use: active || gameplay?.activation === "ACTIVE" ? "ACTIVE" : "PASSIVE",
      name,
      // A cooldown told in brackets inside a sentence stays there, so it is not told again.
      seconds: seconds === null || Number(itemEffectFacts(kept).cooldownSeconds) === seconds ? [] : [seconds],
      text: kept,
      // Without amounts nothing tells which of two is stronger, so there only the same words are the same effect.
      ...(gameplay?.unique &&
        (amounts.length
          ? { unique: gameplay.key, amount: Math.max(...amounts) }
          : { unique: `${gameplay.key}|${text}` })),
    }
  })
}

/** The one effect of an enchantment. */
export function enchantmentEffect(entry: WarehouseEnchantment, locale: string): BuildEffect {
  const { activation, cooldownSeconds: first, cooldownMaxSeconds: last, translations } = entry.content
  const copy = warehouseText(translations, locale)
  return {
    use: activation === "ACTIVE" || activation === "TALENT_UPGRADE" ? activation : "PASSIVE",
    name: null,
    seconds: [first, last === first ? null : last].filter((value) => typeof value === "number"),
    text: withoutCooldown(copy?.description || copy?.summary || "", first ?? null, last),
  }
}

/**
 * The effects among those of several pieces that add nothing, each with the piece whose same effect works in its place:
 * of a unique effect only the strongest works, and of two alike the first.
 */
export function idleEffects<Piece>(pieces: readonly { piece: Piece; effects: readonly BuildEffect[] }[]) {
  const working = new Map<string, { piece: Piece; effect: BuildEffect }>()
  const idle = new Map<BuildEffect, Piece>()
  const told = pieces.flatMap(({ piece, effects }) => effects.map((effect) => ({ piece, effect })))
  for (const next of told) {
    if (!next.effect.unique) continue
    const other = working.get(next.effect.unique)
    if (!other || (next.effect.amount ?? 0) > (other.effect.amount ?? 0)) working.set(next.effect.unique, next)
  }
  for (const { effect } of told) {
    const strongest = effect.unique && working.get(effect.unique)
    if (strongest && strongest.effect !== effect) idle.set(effect, strongest.piece)
  }
  return idle
}
