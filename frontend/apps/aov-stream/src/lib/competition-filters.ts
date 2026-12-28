import type { CompetitionView } from "@aov/community-contracts"
import { isEnglishLocale, marketName } from "@aov/ui/lib/locale-text"
import { foldSearchText } from "@aov/ui/lib/search-text"
import { gameNames } from "./other-games.ts"
import { competitionNames } from "./season-name.ts"

/** What competitions can be narrowed by; "all" (or an empty search) leaves a filter off. */
export type DirectoryFilter = { region: string; search: string }

/** Whether a competition passes the region and the search. */
export function passesFilter(view: CompetitionView, { region, search }: DirectoryFilter) {
  if (region !== "all" && (view.content.tournament.region || null) !== region) return false
  const needle = foldSearchText(search.trim())
  if (!needle) return true
  const { plan, circuit, organizer } = view.content
  return foldSearchText(
    [
      ...competitionNames(view),
      ...gameNames(view),
      plan.circuit,
      plan.organizer,
      circuit?.name,
      circuit?.shortName,
      organizer?.name,
    ]
      .filter(Boolean)
      .join(" "),
  ).includes(needle)
}

/**
 * The regions with how many competitions the search finds in each. They keep the order `order` gives; the region in use
 * stays even when nothing matches it, so the choice never loses its value.
 */
export function regionOptions(
  items: CompetitionView[],
  { region, search }: DirectoryFilter,
  order: (a: [string, number], b: [string, number]) => number,
) {
  const counts = new Map<string, number>()
  for (const view of items) {
    const code = view.content.tournament.region
    if (code && passesFilter(view, { region: "all", search })) counts.set(code, (counts.get(code) ?? 0) + 1)
  }
  if (region !== "all" && !counts.has(region)) counts.set(region, 0)
  return [...counts].sort(order)
}

const REGIONS: Record<string, readonly [string, string]> = {
  ASIA: ["Châu Á", "Asia"],
  SEA: ["Đông Nam Á", "Southeast Asia"],
  EU: ["Châu Âu", "Europe"],
  MENA: ["Trung Đông và Bắc Phi", "Middle East and North Africa"],
}
/** Whether a region is many countries rather than one. */
export const isArea = (code: string) => code === "GLOBAL" || code in REGIONS

const regionNames = new Map<string, Intl.DisplayNames>()

/** A competition's region in the reader's language: a game market, an area such as Southeast Asia, or a country. */
export function competitionRegionName(code: string, locale: string) {
  const area = REGIONS[code]
  if (area) return isEnglishLocale(locale) ? area[1] : area[0]
  const market = marketName(code, locale)
  if (market !== code || !/^[A-Z]{2}$/.test(code)) return market
  let names = regionNames.get(locale)
  if (!names) {
    names = new Intl.DisplayNames([locale], { type: "region", style: "short" })
    regionNames.set(locale, names)
  }
  return names.of(code) || code
}
