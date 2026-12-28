import { normalizedHeroSearch, type HeroPosition } from "../../../lib/hero-classifications.ts"
import { heroNameLetter } from "../../../lib/hero-order.ts"
import type { MatchupModel } from "./matchup-model.ts"
import { placedHeroes, tierOf } from "./matchup-tiers.ts"

export type BoardOrder = "tier" | "name"

/** Heroes that stand together on the board: a tier, the heroes of a letter, or those a search found (no name). */
export interface BoardRack {
  name: string
  heroes: string[]
}

/** The heroes of the board in one order, in one lane alone when asked, or those whose names hold a word. */
export function boardRacks(
  model: MatchupModel,
  {
    order,
    lane,
    word,
    locale,
    nameOf,
  }: {
    order: BoardOrder
    lane: HeroPosition | null
    word: string
    locale: string
    nameOf: (code: string) => string
  },
): BoardRack[] {
  const placed = placedHeroes(model, "all", lane)
  const needle = normalizedHeroSearch(word)
  if (needle) {
    const at = (code: string) => normalizedHeroSearch(nameOf(code)).indexOf(needle)
    const found = placed.map(({ hero }) => hero.code).filter((code) => at(code) >= 0)
    return found.length ? [{ name: "", heroes: found.sort((a, b) => at(a) - at(b)) }] : []
  }
  const racks = new Map<string, string[]>()
  const put = (name: string, code: string) => racks.set(name, [...(racks.get(name) ?? []), code])
  if (order === "tier") for (const { hero, standing } of placed) put(`T${tierOf(standing.step).tier}`, hero.code)
  else {
    const collator = new Intl.Collator(locale, { sensitivity: "base", numeric: true })
    const codes = placed.map(({ hero }) => hero.code)
    codes.sort(
      (a, b) =>
        heroNameLetter(nameOf(a)).localeCompare(heroNameLetter(nameOf(b))) || collator.compare(nameOf(a), nameOf(b)),
    )
    for (const code of codes) put(heroNameLetter(nameOf(code)), code)
  }
  return [...racks].map(([name, heroes]) => ({ name, heroes }))
}
