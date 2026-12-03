/**
 * The cooldown reduction a reader tries on a skill's cooldown, as items and arcana give it. The game caps it at 40
 * percent (ADR-036) and gives it in steps of 5, so the slider stops at every step from none to the cap. One value
 * serves the whole Wiki: it holds from one skill and one hero to the next.
 */
export const COOLDOWN_REDUCTION_CAP = 40
export const COOLDOWN_REDUCTION_STEP = 5

/** Every stop of the slider, from no reduction to the cap. */
export const COOLDOWN_REDUCTION_STOPS: readonly number[] = Array.from(
  { length: COOLDOWN_REDUCTION_CAP / COOLDOWN_REDUCTION_STEP + 1 },
  (_, index) => index * COOLDOWN_REDUCTION_STEP,
)

/** A saved reduction, or none where the value is not a stop of the slider. */
export const savedReduction = (value: unknown) =>
  typeof value === "number" && COOLDOWN_REDUCTION_STOPS.includes(value) ? value : 0

/**
 * Whether a skill's cooldown takes the reduction: one in a slot of the kit does, a passive does not, so its cooldown
 * stays as the game lists it.
 */
export const takesReduction = (kind: string, slot: number | null) => kind !== "PASSIVE" && slot != null && slot >= 1

/** A cooldown after the reduction, to a tenth of a second as the game writes its numbers. */
export const reducedCooldown = (seconds: number, reduction: number) =>
  Math.round((seconds * (100 - reduction)) / 10) / 10

/**
 * The cooldown at each rank after the reduction, from the level table's values, or the skill's one cooldown when it
 * has no table. Empty when neither is known.
 */
export function reducedRanks(ranks: readonly number[] | null, cooldown: number | null, reduction: number): number[] {
  const values = ranks?.length ? ranks : cooldown != null ? [cooldown] : []
  return values.map((value) => reducedCooldown(value, reduction))
}

/** The cooldown from the first to the last rank after the reduction ("4.2s → 3.3s"), or null when none is known. */
export function cooldownReading(
  ranks: readonly number[] | null,
  cooldown: number | null,
  reduction: number,
): string | null {
  const values = reducedRanks(ranks, cooldown, reduction)
  if (!values.length) return null
  const first = `${values[0]}s`
  const last = `${values.at(-1)}s`
  return first === last ? first : `${first} → ${last}`
}
