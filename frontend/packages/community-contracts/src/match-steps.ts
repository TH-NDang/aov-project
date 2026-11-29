import type { PlannedMatch } from "./competition"

/** What a step of a league counts: the rounds or weeks the plan names, or the days matches were played on. */
export type StepKind = "ROUND" | "WEEK" | "MATCHDAY" | "DAY"

/** A step of some matches, with the items that fall in it as they were given. */
export type PlanStep<T> = {
  /** The number of a round or a week, or a day as yyyy-mm-dd. */
  key: string
  kind: StepKind
  /** The number of a round, week or match day; 0 for a day. */
  number: number
  /** The days of its matches, yyyy-mm-dd, the first one first. */
  days: string[]
  items: T[]
}

const LABELS: [RegExp, StepKind][] = [
  [/^(?:vòng|round) (\d+)$/i, "ROUND"],
  [/^(?:(?:match ?)?week|tuần) (\d+)$/i, "WEEK"],
  [/^(?:match ?day|day|ngày(?: thi đấu)?) (\d+)$/i, "MATCHDAY"],
]

/** The round, week or match day a label names among its parts ("Round 12 · FPL vs SGP"). */
export function labelStep(label: string | null | undefined): { kind: StepKind; number: number } | null {
  for (const part of (label ?? "").split("·").map((item) => item.trim()))
    for (const [pattern, kind] of LABELS) {
      const match = pattern.exec(part)
      if (match) return { kind, number: Number(match[1]) }
    }
  return null
}

/**
 * The steps of some matches of one stage, the earliest first: the rounds, weeks or match days all their labels name,
 * else the rounds of the plan, else the days they are played on (`dayOf`). None while all of them fall in one. Imported
 * plans number every match round 1 and keep the round in the label, which is why the label comes first.
 */
export function planSteps<T>(
  items: T[],
  matchOf: (item: T) => Pick<PlannedMatch, "label" | "round">,
  dayOf: (item: T) => string | null,
): PlanStep<T>[] {
  const labels = items.map((item) => labelStep(matchOf(item).label))
  const named = labels.every((step) => step && step.kind === labels[0]!.kind)
  const numbers = named ? labels.map((step) => step!.number) : items.map((item) => matchOf(item).round)
  const days = items.map(dayOf)
  let of: (index: number) => Pick<PlanStep<T>, "key" | "kind" | "number"> | null
  if (new Set(numbers).size > 1)
    of = (index) => ({ key: String(numbers[index]), kind: named ? labels[0]!.kind : "ROUND", number: numbers[index]! })
  else if (new Set(days.filter(Boolean)).size > 1)
    of = (index) => (days[index] ? { key: days[index], kind: "DAY", number: 0 } : null)
  else return []

  const steps = new Map<string, Pick<PlanStep<T>, "key" | "kind" | "number"> & { items: T[] }>()
  items.forEach((item, index) => {
    const step = of(index)
    if (!step) return
    const known = steps.get(step.key) ?? { ...step, items: [] }
    known.items.push(item)
    steps.set(step.key, known)
  })
  return [...steps.values()]
    .map((step) => ({ ...step, days: [...new Set(step.items.flatMap((item) => dayOf(item) ?? []))].sort() }))
    .sort((x, y) => x.number - y.number || (x.days[0] ?? "").localeCompare(y.days[0] ?? ""))
}
