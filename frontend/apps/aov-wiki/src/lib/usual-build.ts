import { BUILD_ITEM_SLOTS, onePerBuild } from "@aov/ui/lib/build-items"
import { enchantmentBranches } from "@aov/ui/lib/hero-builds"
import { JUNGLE_SPELL } from "@aov/ui/lib/build-fit"
import type { PublicBuild } from "./hero-api"

/**
 * What the top players of every market usually build on a hero, added up from the recommended builds of all markets
 * (ADR-026): the six items most of them hold, what they buy instead, and their usual enchantments, arcana and talent.
 * A hero played in more than one way (jungle, support, lane) is added up for each way on its own, so a jungle item
 * never lands beside a support item.
 */

/** The builds of one market, as read. */
export interface MarketBuilds {
  regionCode: string
  builds: readonly PublicBuild[]
}

export type HeroWay = "JUNGLE" | "SUPPORT" | "LANE"

/** Something players chose, with how many of them did. */
export interface Choice {
  id: string
  players: number
}

export interface UsualItem extends Choice {
  /** What the players without this item hold in its place, the most common first. */
  instead: Choice[]
}

/** A group of enchantments chosen together: the three of a branch, or the two side ones. */
export interface EnchantmentGroup {
  ids: string[]
  players: number
}

export interface UsualBuild {
  way: HeroWay
  /** Players whose builds were added up; every `players` below is out of this. */
  players: number
  /** The usual items in the order they are bought. */
  items: UsualItem[]
  main: EnchantmentGroup[]
  side: EnchantmentGroup[]
  /** The arcana page nearest to all pages; `players` counts those who hold that stone at all. */
  arcana: (Choice & { quantity: number })[]
  spells: Choice[]
  /** What the players of one market choose far more than the others do, for the markets that stand out. */
  markets: { regionCode: string; players: number; items: Choice[]; spells: Choice[] }[]
  /** The usual build in the shape of a recommended one, to open on the Build page. */
  build: PublicBuild
}

/** How many other choices are kept beside the usual one. */
const INSTEAD = 2
/** A choice of a single player among many says nothing yet. */
const isChoice = (players: number, of: number) => players >= 2 && players / of >= 0.15
/** How far a market's share of an item must be above that of the other markets to stand out. */
const STANDS_OUT = 0.6

type Played = { regionCode: string; build: PublicBuild }

const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

/** Counts each key once a player, the most chosen first; equal ones stay in the order they came. */
function tally<T>(entries: readonly T[], keysOf: (entry: T) => Iterable<string>): Choice[] {
  const counts = new Map<string, number>()
  for (const entry of entries) for (const id of new Set(keysOf(entry))) counts.set(id, (counts.get(id) ?? 0) + 1)
  return [...counts].map(([id, players]) => ({ id, players })).sort((a, b) => b.players - a.players)
}

const holds = (build: PublicBuild, itemId: string) => build.items.some((item) => item.itemId === itemId)

function wayOf(build: PublicBuild, groupOf: (itemId: string) => string | null | undefined): HeroWay {
  if (build.spellCode === JUNGLE_SPELL) return "JUNGLE"
  return build.items.some((item) => groupOf(item.itemId) === "phu-tro") ? "SUPPORT" : "LANE"
}

/** The six usual items in buying order, with what is held in their place. */
function usualItems(played: readonly Played[], groupOf: (itemId: string) => string | null | undefined): UsualItem[] {
  const slots = new Map<string, number[]>()
  for (const { build } of played)
    for (const item of build.items) slots.set(item.itemId, [...(slots.get(item.itemId) ?? []), item.slot])
  const slotOf = (id: string) => mean(slots.get(id)!)
  const chosen = tally(played, ({ build }) => build.items.map((item) => item.itemId)).sort(
    (a, b) => b.players - a.players || slotOf(a.id) - slotOf(b.id),
  )
  // A shop group a hero holds one item of is chosen first as a whole: most players buy boots, if not the same pair.
  const leaders = new Map<string, Choice>()
  for (const choice of chosen) {
    const group = groupOf(choice.id)
    if (onePerBuild(group) && !leaders.has(group!)) leaders.set(group!, choice)
  }
  const kept = [...leaders].flatMap(([group, leader]) => {
    const holders = played.filter(({ build }) => build.items.some((item) => groupOf(item.itemId) === group)).length
    return holders * 2 > played.length ? [leader] : []
  })
  const free = chosen.filter((choice) => !onePerBuild(groupOf(choice.id)))
  const six = [...kept, ...free].slice(0, BUILD_ITEM_SLOTS)

  // Each other item goes under the usual one its holders are most often without.
  const instead = new Map<string, Choice[]>(six.map((item) => [item.id, []]))
  for (const other of chosen) {
    if (instead.has(other.id) || !isChoice(other.players, played.length)) continue
    const holders = played.filter(({ build }) => holds(build, other.id))
    const without = (id: string) => holders.filter(({ build }) => !holds(build, id)).length / holders.length
    const group = groupOf(other.id)
    const place =
      six.find((item) => onePerBuild(group) && groupOf(item.id) === group) ??
      six
        .filter((item) => !onePerBuild(groupOf(item.id)))
        .sort(
          (a, b) =>
            without(b.id) - without(a.id) ||
            Math.abs(slotOf(a.id) - slotOf(other.id)) - Math.abs(slotOf(b.id) - slotOf(other.id)),
        )[0]
    if (place) instead.get(place.id)!.push(other)
  }
  return six
    .sort((a, b) => slotOf(a.id) - slotOf(b.id))
    .map((item) => ({ ...item, instead: instead.get(item.id)!.slice(0, INSTEAD) }))
}

/** The page the others are nearest to, as pages often differ by a stone or two. */
function usualArcana(played: readonly Played[]): UsualBuild["arcana"] {
  const pages = played.map(({ build }) => build.arcana).filter((page) => page.length)
  if (!pages.length) return []
  const counts = pages.map((page) => new Map(page.map((entry) => [entry.arcanaId, entry.quantity])))
  const apart = (a: Map<string, number>, b: Map<string, number>) =>
    [...new Set([...a.keys(), ...b.keys()])].reduce((sum, id) => sum + Math.abs((a.get(id) ?? 0) - (b.get(id) ?? 0)), 0)
  const far = counts.map((page) => counts.reduce((sum, other) => sum + apart(page, other), 0))
  const page = pages[far.indexOf(Math.min(...far))]!
  return page.map((entry) => ({
    id: entry.arcanaId,
    quantity: entry.quantity,
    players: counts.filter((other) => other.has(entry.arcanaId)).length,
  }))
}

function enchantmentGroups(played: readonly Played[], part: "main" | "side"): EnchantmentGroup[] {
  return tally(played, ({ build }) => {
    const ids = enchantmentBranches(build.enchantments)[part].map((entry) => entry.enchantmentId)
    return ids.length ? [ids.join()] : []
  })
    .filter((group, at) => at === 0 || isChoice(group.players, played.length))
    .slice(0, INSTEAD)
    .map((group) => ({ ids: group.id.split(","), players: group.players }))
}

/** What each market chooses at least {@link STANDS_OUT} more often than the players of the others. */
function marketHabits(played: readonly Played[]): UsualBuild["markets"] {
  const regions = [...new Set(played.map((entry) => entry.regionCode))]
  return regions.flatMap((regionCode) => {
    const own = played.filter((entry) => entry.regionCode === regionCode)
    const rest = played.filter((entry) => entry.regionCode !== regionCode)
    if (own.length < 2 || rest.length < 2) return []
    const standOut = (keysOf: (entry: Played) => string[]) => {
      const elsewhere = new Map(tally(rest, keysOf).map((choice) => [choice.id, choice.players / rest.length]))
      return tally(own, keysOf)
        .filter(({ id, players }) => players >= 2 && players / own.length - (elsewhere.get(id) ?? 0) >= STANDS_OUT)
        .slice(0, 3)
    }
    const items = standOut(({ build }) => build.items.map((item) => item.itemId))
    const spells = standOut(({ build }) => (build.spellId ? [build.spellId] : []))
    return items.length || spells.length ? [{ regionCode, players: own.length, items, spells }] : []
  })
}

function usualBuild(
  way: HeroWay,
  played: readonly Played[],
  groupOf: (itemId: string) => string | null | undefined,
): UsualBuild {
  const items = usualItems(played, groupOf)
  const main = enchantmentGroups(played, "main")
  // The side pair is the usual one among those with the usual branch, so the two always go together.
  const sameBranch = played.filter(
    ({ build }) =>
      enchantmentBranches(build.enchantments)
        .main.map((entry) => entry.enchantmentId)
        .join() === main[0]?.ids.join(),
  )
  const usualSide = enchantmentGroups(sameBranch, "side")[0]?.ids.join()
  const side = enchantmentGroups(played, "side").sort(
    (a, b) => Number(b.ids.join() === usualSide) - Number(a.ids.join() === usualSide),
  )
  const arcana = usualArcana(played)
  const spells = tally(played, ({ build }) => (build.spellId ? [build.spellId] : []))
    .filter((spell, at) => at === 0 || isChoice(spell.players, played.length))
    .slice(0, INSTEAD + 1)

  const codes = new Map<string, string | null>()
  for (const { build } of played) {
    for (const item of build.items) codes.set(item.itemId, item.code)
    for (const entry of build.enchantments) codes.set(entry.enchantmentId, entry.code)
    for (const entry of build.arcana) codes.set(entry.arcanaId, entry.code)
    if (build.spellId) codes.set(build.spellId, build.spellCode)
  }
  const codeOf = (id: string) => codes.get(id) ?? null
  const set = [...(main[0]?.ids ?? []), ...(usualSide?.split(",") ?? [])]
  return {
    way,
    players: played.length,
    items,
    main,
    side,
    arcana,
    spells,
    markets: marketHabits(played),
    build: {
      contentKey: `usual-${way}`,
      positions: [1],
      items: items.map((item, at) => ({ slot: at + 1, itemId: item.id, code: codeOf(item.id) })),
      enchantments: set.map((id, at) => ({ slot: at + 1, enchantmentId: id, code: codeOf(id) })),
      arcanaPageId: null,
      arcana: arcana.map((entry) => ({ arcanaId: entry.id, code: codeOf(entry.id), quantity: entry.quantity })),
      arcanaPageUse: null,
      spellId: spells[0]?.id ?? null,
      spellCode: spells[0] ? codeOf(spells[0].id) : null,
    },
  }
}

/**
 * The usual build of each way the hero is played, the most common way first. A way only one player takes is left out
 * beside a more common one, and where every way has a single player all are added up together.
 */
export function usualBuilds(
  markets: readonly MarketBuilds[],
  groupOf: (itemId: string) => string | null | undefined,
): UsualBuild[] {
  // Builds of equal content come once with every place they hold; each place is one player.
  const played = markets.flatMap(({ regionCode, builds }) =>
    builds.flatMap((build) => build.positions.map((): Played => ({ regionCode, build }))),
  )
  if (!played.length) return []
  const ways = new Map<HeroWay, Played[]>()
  for (const entry of played) {
    const way = wayOf(entry.build, groupOf)
    ways.set(way, [...(ways.get(way) ?? []), entry])
  }
  const ordered = [...ways].sort(([, a], [, b]) => b.length - a.length)
  const common = ordered.filter(([, entries]) => entries.length >= 2)
  if (!common.length) return [usualBuild(ordered[0]![0], played, groupOf)]
  return common.map(([way, entries]) => usualBuild(way, entries, groupOf))
}
