/**
 * The one short word a hero's change is tagged with: the words players use, the same in every language. Most follow the
 * tone of the change (`patchChangeTone`); a fix keeps its own word, since "Tweak" would hide that something was broken.
 */
const BY_TONE: Record<string, string> = {
  up: "Buff",
  down: "Nerf",
  rework: "Rework",
  new: "New",
  adjust: "Tweak",
}
const FIXES = new Set(["FIX", "BUG_FIX"])

export function changeShortWord(kind: string, tone: string) {
  if (FIXES.has(kind)) return "Fix"
  return BY_TONE[tone] ?? BY_TONE.adjust!
}

/**
 * Counts of change kinds by the word they are tagged with, so kinds that share a tag (a balance and an adjustment are
 * both "Tweak") are counted once. Each tag keeps the first kind that has it; the list follows `rank`.
 */
export function countsByTag(
  kinds: ReadonlyMap<string, number>,
  toneOf: (kind: string) => string,
  rank: (kind: string) => number,
): [kind: string, count: number][] {
  const tags = new Map<string, [kind: string, count: number]>()
  for (const [kind, count] of kinds) {
    const word = changeShortWord(kind, toneOf(kind))
    const [first, counted] = tags.get(word) ?? [kind, 0]
    tags.set(word, [first, counted + count])
  }
  return [...tags.values()].sort(([a], [b]) => rank(a) - rank(b))
}
