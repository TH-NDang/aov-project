import { useMemo } from "react"
import { useLocation, useSearchParams } from "react-router"
import { useDetailOpen } from "@/hooks/use-detail-open"
import type { RecordedChangeSet } from "@/features/publishing/components/patch-changes/patch-change-lines"
import { heroGroups } from "./hero-groups"
import type { HeroDraftEntry } from "./use-hero-drafts"

/**
 * The heroes of a patch as they are listed, and the one that is open: the address names it, so a link leads to it and a
 * reload comes back to it. The first of the list is open until another is picked.
 */
export function usePatchHeroes(
  changes: readonly RecordedChangeSet[],
  drafts: ReadonlyMap<string, HeroDraftEntry>,
  /** Whether a hero the patch does not hold may be opened, to be written about. */
  isAddable: (heroId: string) => boolean,
) {
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const view = useDetailOpen()
  const asked = params.get("hero")
  const recorded = useMemo(() => new Map(changes.map((change) => [change.heroId, change])), [changes])

  const unsaved = [...drafts]
    .filter(([heroId, entry]) => !recorded.has(heroId) && (entry.dirty || entry.saving))
    .map(([heroId]) => heroId)
  if (asked && !recorded.has(asked) && !unsaved.includes(asked) && isAddable(asked)) unsaved.push(asked)
  const groups = heroGroups(changes, unsaved)
  const listed = groups.flatMap((group) => group.heroes.map((hero) => hero.heroId))
  const at = Math.max(asked ? listed.indexOf(asked) : 0, 0)
  const selected = listed.at(at)

  /** Another hero takes the place of the open one; on a phone the first one opened is a step of the history. */
  const open = (heroId: string) => {
    if (view.compact && !view.opened) return view.show({ hero: heroId })
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set("hero", heroId)
        return next
      },
      { replace: true, state, preventScrollReset: true },
    )
  }
  /** Back to the list, with the first hero open where both are on the screen. */
  const leave = () => {
    if (view.opened) return view.close()
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete("hero")
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }
  return { groups, listed, recorded, unsaved, at, selected, view, open, leave }
}
