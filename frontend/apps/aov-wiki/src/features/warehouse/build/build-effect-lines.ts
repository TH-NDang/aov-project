import { itemEffectFacts, itemReaderContent } from "@aov/ui/lib/item-description"
import { spellEffectLines } from "@aov/ui/lib/spell-text"
import { warehouseText } from "@aov/ui/lib/warehouse-content"
import type { WarehouseEnchantment, WarehouseItem } from "../use-item-catalog"

/** How an effect comes to work: the player presses it, it works by itself, or it changes the talent. */
export type EffectUse = "ACTIVE" | "PASSIVE" | "TALENT_UPGRADE"

/** An effect a part of the build brings, with its cooldown apart from its text, which then leaves it out. */
export interface BuildEffect {
  use: EffectUse
  /** An effect the game leaves without a name goes by the name of what brings it. */
  name: string | null
  /** The first and the last cooldown, for one that grows with each use; none for an effect always at hand. */
  seconds: readonly number[]
  text: string
  /** What a unique effect goes by: however many items carry it, only the strongest works. */
  unique?: string
  /** The most a unique effect adds to a stat, which tells the strongest. */
  amount?: number
}

/** An effect with everything in the part that brings it, the piece it is told for first. */
export type PartEffect<Piece> = BuildEffect & { from: readonly Piece[] }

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
    const amounts = (gameplay?.grants ?? []).map((grant) => grant.maxValue ?? grant.value ?? 0)
    return {
      use: active || gameplay?.activation === "ACTIVE" ? "ACTIVE" : "PASSIVE",
      name,
      seconds: seconds === null ? [] : [seconds],
      text: withoutCooldown(text, seconds),
      ...(gameplay?.unique && amounts.length > 0 && { unique: gameplay.key, amount: Math.max(...amounts) }),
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

/** Tells an effect once, however many pieces bring it: one in the same words, or a unique one at its strongest. */
export function effectsOnce<Piece>(told: readonly PartEffect<Piece>[]): PartEffect<Piece>[] {
  const once: PartEffect<Piece>[] = []
  for (const effect of told) {
    const at = once.findIndex((other) =>
      effect.unique ? other.unique === effect.unique : other.name === effect.name && other.text === effect.text,
    )
    const same = once[at]
    if (!same) once.push(effect)
    else if ((effect.amount ?? 0) > (same.amount ?? 0)) once[at] = { ...effect, from: [...effect.from, ...same.from] }
    else once[at] = { ...same, from: [...same.from, ...effect.from] }
  }
  return once
}
