/**
 * The one kind a section's tag stands for, from the kinds of change the version in force made to the section: something
 * new comes first; a version that made one kind of change is tagged with it; one that moved numbers among other changes
 * reads as a balance; anything else as an update.
 */
export function sectionTagKind(kinds: readonly string[]): string {
  if (kinds.some((kind) => kind === "RELEASE" || kind === "ADDED")) return "ADDED"
  const distinct = [...new Set(kinds)]
  if (distinct.length === 1) return distinct[0]!
  if (distinct.some((kind) => kind === "BUFF" || kind === "NERF" || kind === "REWORK")) return "BALANCE"
  return "UPDATED"
}
