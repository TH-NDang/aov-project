import type { RankingHero, RankingMetric, RankingValue } from "./ranking-api"
import { METRICS, parseNumber } from "./ranking-model"

/** What was typed over the numbers of a hero and is not saved yet. */
export type TypedCells = Partial<Record<RankingMetric, string>>
/** The same for every hero, by its id. */
export type TypedValues = ReadonlyMap<string, TypedCells>

export interface ValueEdit {
  heroId: string
  value: RankingValue
  /** Empty takes the number off the Wiki. */
  number: number | null
}

/** Whether a text says what is recorded already. A number in doubt is settled by typing it again. */
function saysNothingNew(value: RankingValue, text: string) {
  if (!text.trim()) return value.number == null
  return !value.needsReview && parseNumber(text) === value.number
}

/** What keeps a typed number from being saved, said beside its box. */
export function problemOf(metric: RankingMetric, text: string | undefined) {
  if (!text?.trim()) return undefined
  const number = parseNumber(text)
  if (number == null) return METRICS[metric].percent ? "Gõ như 49,42" : "Gõ như 62434,26"
  return METRICS[metric].percent && number > 100 ? "Tối đa 100%" : undefined
}

export function withText(typed: TypedValues, hero: RankingHero, metric: RankingMetric, text: string): TypedValues {
  const value = hero.values.find((entry) => entry.metric === metric)
  if (!value) return typed
  const cells = { ...typed.get(hero.heroId) }
  if (saysNothingNew(value, text)) delete cells[metric]
  else cells[metric] = text
  const next = new Map(typed)
  if (Object.keys(cells).length) next.set(hero.heroId, cells)
  else next.delete(hero.heroId)
  return next
}

/** What can be saved now, how many numbers were typed, and how many of those cannot be saved as they stand. */
export function readyValues(heroes: readonly RankingHero[], typed: TypedValues) {
  const ready: ValueEdit[] = []
  let count = 0
  for (const { heroId, values } of heroes) {
    const cells = typed.get(heroId)
    if (!cells) continue
    for (const value of values) {
      const text = cells[value.metric]
      if (text === undefined) continue
      count++
      if (!problemOf(value.metric, text)) ready.push({ heroId, value, number: parseNumber(text) })
    }
  }
  return { ready, count, waiting: count - ready.length }
}
