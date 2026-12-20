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

/**
 * A part with the lesser parts some builds stopped at on the way to it, most often first, and in how many builds it was
 * sold before the end.
 */
export type UsualPart = PartCount & {
  from: PartCount[]
  sold: number
  /** For a part of a group a hero holds one item of: the parts of that group bought after it where it was sold. */
  soldFor: PartCount[]
  /** The mean of its first place among the finished items of the builds that show it; null where none is known. */
  at: number | null
  /** Whether the shop builds other items from it: held or sold as it is, it was left part of the way. */
  component: boolean
}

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
 * The item a lesser one is shown under: the one item the shop builds from it, where these builds show that item at
 * least as often. A lesser item that goes into several items, such as a long blade, says nothing of which one a build
 * was heading for, so it stays a stop of its own; so does one built more often than the item it goes into.
 */
function parentOf(
  place: number,
  places: number[],
  items: BuildPart[],
  shops: Map<string, ItemShop>,
  games: Map<number, number>,
) {
  const into = shopOf(items[place]!, shops)?.into ?? []
  if (into.length !== 1) return null
  const parent = places.find((other) => other !== place && items[other]!.id === into[0])
  if (parent == null) return null
  const { tier } = items[place]!
  const higher = tier == null || items[parent]!.tier == null || items[parent]!.tier! > tier
  return higher && (games.get(parent) ?? 0) >= (games.get(place) ?? 0) ? parent : null
}

const shopOf = ({ id }: BuildPart, shops: Map<string, ItemShop>) => (id ? shops.get(id) : undefined)

/**
 * The items of some games of a hero in the order they usually come. Boots, the jungle item and the support item make a
 * stop each, whichever of their group was built; an item some builds stopped short of sits under the one it becomes;
 * the rest stand alone. Stops come by their mean first place. Protective items are counted apart, most built first.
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
  const sold = new Map<number, number>()
  for (const build of showing)
    for (const place of new Set(build.sold ?? [])) sold.set(place, (sold.get(place) ?? 0) + 1)
  const groupOf = (place: number) => shopOf(items[place]!, shops)?.group ?? null
  const soldFor = (place: number): PartCount[] => {
    const group = groupOf(place)
    if (!onePerBuild(group)) return []
    const after = new Map<number, number>()
    for (const build of core) {
      if (!build.sold?.includes(place)) continue
      const later = build.items.slice(build.items.indexOf(place) + 1)
      for (const other of new Set(later.filter((other) => other !== place && items[other] && groupOf(other) === group)))
        after.set(other, (after.get(other) ?? 0) + 1)
    }
    return [...after].map(([other, games]) => ({ part: items[other]!, games })).sort(byGames)
  }
  const meanAt = (place: number) => {
    const places = [...(first.get(place)?.values() ?? [])]
    return places.length ? places.reduce((sum, at) => sum + at, 0) / places.length : null
  }

  const under = new Map<number, number[]>()
  for (const place of places) {
    const parent = parentOf(place, places, items, shops, seen)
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
        sold: sold.get(place) ?? 0,
        soldFor: soldFor(place),
        at: meanAt(place),
        component: (shopOf(items[place]!, shops)?.into.length ?? 0) > 0,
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
      .map(([place, games]): UsualPart => ({
        part: items[place]!,
        games,
        from: [],
        sold: sold.get(place) ?? 0,
        soldFor: [],
        at: null,
        component: false,
      }))
      .sort(byGames),
  }
}
