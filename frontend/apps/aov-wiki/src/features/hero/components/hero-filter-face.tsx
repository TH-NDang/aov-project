import type { ReactNode } from "react"
import { HeroGlyph } from "../../../components/hero-glyph"
import type { HeroFilterGroup } from "../../../components/hero-filter-tiles"
import { heroOptionShort } from "../../../lib/hero-classifications"

/** What a field shows of the groups it opens: the chosen marks, or its own mark and name when nothing is chosen. */
export function filterFace(groups: readonly HeroFilterGroup[], idle: ReactNode, name: string) {
  const chosen = groups.flatMap((group) => group.options.filter((option) => group.selected.includes(option.value)))
  return {
    mark: chosen.length
      ? chosen.slice(0, 3).map((option) => <HeroGlyph key={option.value} name={option.glyph} />)
      : idle,
    name: chosen.length === 1 ? heroOptionShort(chosen[0]!) : name,
    count: chosen.length,
    chosen: chosen.length > 0,
  }
}
