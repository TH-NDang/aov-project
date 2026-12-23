import { CHANGE_KIND_ORDER, changeKindLabel } from "@aov/ui/lib/change-kinds"
import { changeSetKind } from "@aov/ui/lib/hero-history"
import type { RecordedChangeSet } from "@/features/publishing/components/patch-changes/patch-change-lines"

export interface PatchHero {
  heroId: string
  /** What the patch holds about the hero; none while it is only being written. */
  change?: RecordedChangeSet
}

export interface HeroGroup {
  title: string
  heroes: PatchHero[]
}

/**
 * The heroes of a patch by what it did to them, in the order readers look for, each group in the patch's own order.
 * Heroes not saved yet come first. A hero moves to another group once its new assessment is saved, never while it is
 * being edited.
 */
export function heroGroups(changes: readonly RecordedChangeSet[], unsaved: readonly string[]): HeroGroup[] {
  const kinds = new Map<string, PatchHero[]>()
  for (const change of changes) {
    const kind = changeSetKind(change) ?? "OTHER"
    kinds.set(kind, [...(kinds.get(kind) ?? []), { heroId: change.heroId, change }])
  }
  const known = CHANGE_KIND_ORDER.filter((kind) => kinds.has(kind))
  const rest = [...kinds.keys()].filter((kind) => !(CHANGE_KIND_ORDER as readonly string[]).includes(kind))
  return [
    ...(unsaved.length ? [{ title: "Chưa lưu", heroes: unsaved.map((heroId) => ({ heroId })) }] : []),
    ...known.map((kind) => ({ title: changeKindLabel(kind, "vi-VN"), heroes: kinds.get(kind)! })),
    ...(rest.length ? [{ title: "Khác", heroes: rest.flatMap((kind) => kinds.get(kind)!) }] : []),
  ]
}
