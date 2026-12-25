import type { BuildPart, Catalog, HeroBuild, HeroBuilds } from "@aov/community-contracts"
import { onePerBuild } from "@aov/ui/lib/build-items"
import type { PartCount } from "./hero-page-model.ts"

/** What the game's catalogue says of an item: its shop group, the items it is built from and the items it goes into. */
export type ItemShop = { group: string | null; components: string[]; into: string[] }

/** The shop group, the recipe and the items it goes into of every item a catalogue knows, by the item's id. */
export function itemShops({ items }: Pick<Catalog, "items">): Map<string, ItemShop> {
  const into = new Map<string, string[]>()
  for (const item of items)
    for (const component of new Set(item.components ?? []))
      into.set(component, [...(into.get(component) ?? []), item.id])
  return new Map(
    items.map((item) => [
      item.id,
      { group: item.shop?.category ?? null, components: item.components ?? [], into: into.get(item.id) ?? [] },
    ]),
  )
}

/** A part with the lesser parts some builds stopped at on the way to it, most often first. */
export type UsualPart = PartCount & { from: PartCount[] }

/**
 * One stop of the usual order: an item alone, or the items of a shop group a hero holds one of (boots, the jungle item,
 * the support item), most built first.
 */
export type UsualStep = {
  /** The shop group, for a group a hero holds one item of; null for an item alone. */
  group: string | null
  parts: UsualPart[]
  /** Builds that show any part of the step. */
  games: number
  /** Where the step usually comes: the mean of its first place in each build that shows it, 0 the first item bought. */
  at: number
}

/** A player's or a hero's items in the order they usually come, and the items bought for protection. */
export type UsualBuild = { of: number; steps: UsualStep[]; protective: UsualPart[] }

/** The components of other items say nothing about what a player was building towards. */
const FINISHED_TIER = 2
const isFinished = ({ tier }: BuildPart) => tier == null || tier >= FINISHED_TIER

const byGames = (x: PartCount, y: PartCount) => y.games - x.games || x.part.name.localeCompare(y.part.name)

/** In how many builds each place of the list appears, and its first place among the finished items of each. */
function placesOf(builds: HeroBuild[], items: BuildPart[]) {
  const games = new Map<number, number>()
  const first = new Map<number, Map<number, number>>()
  builds.forEach((build, index) => {
    const finished = build.items.filter((place) => items[place] && isFinished(items[place]))
    finished.forEach((place, at) => {
      const seen = first.get(place) ?? new Map<number, number>()
      if (!seen.has(index)) {
        seen.set(index, at)
        games.set(place, (games.get(place) ?? 0) + 1)
      }
      first.set(place, seen)
    })
  })
  return { games, first }
}

/**
 * The item a lesser one is shown under. Its candidates are the items it goes into that these builds show; each build
 * that stopped at it names the one it was likely heading for, the most built of those it does not hold yet, one made
 * of the lesser item alone first among the equally built; the candidate most builds name wins. A lesser item none of
 * whose items these builds show stands alone.
 */
function parentOf(
  place: number,
  places: number[],
  items: BuildPart[],
  shops: Map<string, ItemShop>,
  games: Map<number, number>,
  builds: HeroBuild[],
) {
  const item = items[place]!
  const into = new Set(shopOf(item, shops)?.into ?? [])
  const madeOfIt = (other: number) => {
    const components = shopOf(items[other]!, shops)?.components ?? []
    return components.length === 1 && components[0] === item.id
  }
  const candidates = places.filter((other) => {
    const parent = items[other]!
    if (other === place || !parent.id || !into.has(parent.id)) return false
    return item.tier == null || parent.tier == null || parent.tier > item.tier
  })
  if (!candidates.length) return null
  const ranked = (x: number, y: number) =>
    (games.get(y) ?? 0) - (games.get(x) ?? 0) ||
    Number(madeOfIt(y)) - Number(madeOfIt(x)) ||
    items[x]!.name.localeCompare(items[y]!.name)
  const named = new Map<number, number>()
  for (const build of builds) {
    if (!build.items.includes(place)) continue
    const open = candidates.filter((other) => !build.items.includes(other))
    const heading = [...(open.length ? open : candidates)].sort(ranked)[0]!
    named.set(heading, (named.get(heading) ?? 0) + 1)
  }
  return [...named].sort(([x, many], [y, more]) => more - many || ranked(x, y))[0]?.[0] ?? null
}

const shopOf = ({ id }: BuildPart, shops: Map<string, ItemShop>) => (id ? shops.get(id) : undefined)

/**
 * The items of some games of a hero in the order they usually come. Boots, the jungle item and the support item make a
 * stop each, whichever of their group was built; an item some builds stopped short of sits under the one it likely
 * became; the rest stand alone. Stops come by their mean first place. Protective items are counted apart, most built
 * first.
 */
export function usualBuild(
  { builds, items }: Pick<HeroBuilds, "builds" | "items">,
  games: Iterable<string>,
  shops: Map<string, ItemShop>,
): UsualBuild {
  const counted = new Set(games)
  const own = builds.filter((build) => counted.has(build.gameId))
  const showing = own.filter((build) => build.items.length > 0 || (build.protective?.length ?? 0) > 0)
  const core = showing.filter((build) => build.items.length > 0)
  const { games: seen, first } = placesOf(core, items)
  const places = [...seen.keys()]
  const count = (place: number): PartCount => ({ part: items[place]!, games: seen.get(place) ?? 0 })
  const groupOf = (place: number) => shopOf(items[place]!, shops)?.group ?? null

  const under = new Map<number, number[]>()
  for (const place of places) {
    const parent = parentOf(place, places, items, shops, seen, core)
    if (parent != null) under.set(parent, [...(under.get(parent) ?? []), place])
  }
  const attached = new Set([...under.values()].flat())

  const stops = new Map<string, number[]>()
  for (const place of places.filter((place) => !attached.has(place))) {
    const group = groupOf(place)
    const key = onePerBuild(group) ? `group:${group}` : `item:${place}`
    stops.set(key, [...(stops.get(key) ?? []), place])
  }

  const steps = [...stops].map(([key, members]): UsualStep => {
    const all = members.flatMap((place) => [place, ...(under.get(place) ?? [])])
    const firsts = new Map<number, number>()
    for (const place of all)
      for (const [build, at] of first.get(place) ?? []) firsts.set(build, Math.min(at, firsts.get(build) ?? at))
    const parts = members
      .map((place): UsualPart => ({
        ...count(place),
        from: (under.get(place) ?? []).map(count).sort(byGames),
      }))
      .sort(byGames)
    return {
      group: key.startsWith("group:") ? key.slice("group:".length) : null,
      parts,
      games: firsts.size,
      at: [...firsts.values()].reduce((sum, at) => sum + at, 0) / Math.max(firsts.size, 1),
    }
  })
  steps.sort((x, y) => x.at - y.at || y.games - x.games || byGames(x.parts[0]!, y.parts[0]!))

  const protective = new Map<number, number>()
  for (const build of showing)
    for (const place of new Set(build.protective ?? []))
      if (items[place]) protective.set(place, (protective.get(place) ?? 0) + 1)
  return {
    of: showing.length,
    steps,
    protective: [...protective]
      .map(([place, games]): UsualPart => ({ part: items[place]!, games, from: [] }))
      .sort(byGames),
  }
}
