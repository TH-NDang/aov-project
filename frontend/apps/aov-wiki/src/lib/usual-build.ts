import { BUILD_ITEM_SLOTS, onePerBuild } from "@aov/ui/lib/build-items"
import { PRIMARY_SLOTS } from "@aov/ui/lib/enchantment-set"
import { enchantmentBranches } from "@aov/ui/lib/hero-builds"
import { JUNGLE_SPELL } from "@aov/ui/lib/build-fit"
import type { PublicBuild } from "./hero-api"

/**
 * What the top players of every market usually build on a hero, added up from the recommended builds of all markets
 * (ADR-026): the six items most of them hold, the usual enchantments, arcana and talent, and for each piece only what
 * others take in its place. Every player counts once in the place of a piece and nothing they take is left out, so what
 * is told there adds up to all of them.
 * A hero played in more than one way (jungle, support, lane) is added up for each way on its own, so a jungle item
 * never lands beside a support item.
 */

/** The builds of one market, as read. */
export interface MarketBuilds {
  regionCode: string
  builds: readonly PublicBuild[]
}

export type HeroWay = "JUNGLE" | "SUPPORT" | "LANE"

/** What the armory knows of the pieces, by identifier; nothing while it does not know one. */
export interface PieceCatalog {
  /** The shop group of an item. */
  groupOf: (itemId: string) => string | null | undefined
  /** The branch of an enchantment. */
  branchOf: (enchantmentId: string) => string | null | undefined
  /** The colour of an arcana stone. */
  colorOf: (arcanaId: string) => string | null | undefined
}

/** Something players chose, with how many of them did. */
export interface Choice {
  id: string
  players: number
}

export interface UsualPiece extends Choice {
  /** What the players without this piece take in its place, the most common first; `players` are those who do it here. */
  instead: Choice[]
}

/** Enchantments that only go in together: another main branch, with its three or all five, or two other side ones. */
export interface UsualSet {
  /** The place of the first of them among the five. */
  from: number
  ids: string[]
  players: number
}

/** The ten places of one arcana colour as players fill them: one stone ten times, or a pair that shares them. */
export interface StoneMix {
  stones: { id: string; quantity: number }[]
  players: number
}

export interface UsualColor extends StoneMix {
  color: string
  /** The other ways to fill the colour, the most common first. */
  instead: StoneMix[]
}

export interface UsualBuild {
  way: HeroWay
  /** Players whose builds were added up; every `players` below is out of this. */
  players: number
  /** The usual items in the order they are bought. */
  items: UsualPiece[]
  /** The usual set by slot: the three of the main branch, then the two side ones. */
  enchantments: UsualPiece[]
  /** What others take in the place of the three main enchantments or of the two side ones as a whole. */
  enchantmentSets: UsualSet[]
  /** The arcana page colour by colour: red, purple, green. */
  arcana: UsualColor[]
  spell: UsualPiece | null
  /** The usual build in the shape of a recommended one, to open on the Build page. */
  build: PublicBuild
}

/** The colours of an arcana page in the game's order. */
const COLORS = ["RED", "PURPLE", "GREEN"]

type Played = { build: PublicBuild }

const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

/**
 * Counts each key once a player, the most chosen first. Of equal ones the first is what more players of the hero take
 * whatever way they play it, `everyone`: a way of three players often has no choice two of them share.
 */
function tally<T>(entries: readonly T[], keysOf: (entry: T) => Iterable<string>, everyone = entries): Choice[] {
  const count = (list: readonly T[]) => {
    const counts = new Map<string, number>()
    for (const entry of list) for (const id of new Set(keysOf(entry))) counts.set(id, (counts.get(id) ?? 0) + 1)
    return counts
  }
  const all = count(everyone)
  return [...count(entries)]
    .map(([id, players]) => ({ id, players }))
    .sort((a, b) => b.players - a.players || (all.get(b.id) ?? 0) - (all.get(a.id) ?? 0))
}

/** The first of a tally, with all the others in its place. */
function usualOf([first, ...instead]: readonly Choice[]): UsualPiece | null {
  return first ? { ...first, instead } : null
}

function wayOf(build: PublicBuild, { groupOf }: PieceCatalog): HeroWay {
  if (build.spellCode === JUNGLE_SPELL) return "JUNGLE"
  return build.items.some((item) => groupOf(item.itemId) === "phu-tro") ? "SUPPORT" : "LANE"
}

/** Where each piece stands on average. */
function meanSlots(entries: readonly { id: string; slot: number }[]) {
  const slots = new Map<string, number[]>()
  for (const { id, slot } of entries) slots.set(id, [...(slots.get(id) ?? []), slot])
  return (id: string) => mean(slots.get(id)!)
}

/**
 * The six usual items in buying order, with what is held in their place. Each player's build is laid beside the usual
 * one: their other items, a second copy of a usual one too, fill the places of the usual ones they are without, one for
 * one. What most players change alike is paired first, a pair of boots with the other pair of boots.
 */
function usualItems(played: readonly Played[], everyone: readonly Played[], { groupOf }: PieceCatalog): UsualPiece[] {
  const slotOf = meanSlots(
    played.flatMap(({ build }) => build.items.map((item) => ({ id: item.itemId, slot: item.slot }))),
  )
  const chosen = tally(played, ({ build }) => build.items.map((item) => item.itemId), everyone)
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
  const six = [...kept, ...free].slice(0, BUILD_ITEM_SLOTS).sort((a, b) => slotOf(a.id) - slotOf(b.id))

  const open = played.map(({ build }) => {
    const others = build.items.map((item) => item.itemId)
    const without = new Set<string>()
    for (const { id } of six) {
      if (others.includes(id)) others.splice(others.indexOf(id), 1)
      else without.add(id)
    }
    return { without, others }
  })
  // One of a group goes in the place of its group; any other item in a place that is free to change.
  const groupKept = (id: string) => six.some((item) => onePerBuild(groupOf(id)) && groupOf(item.id) === groupOf(id))
  const fits = (other: string, item: string) =>
    groupKept(other) ? groupOf(item) === groupOf(other) : !onePerBuild(groupOf(item))
  const places = new Map(six.map(({ id }) => [id, [] as Choice[]]))
  for (;;) {
    const pairs = six.flatMap((item) =>
      chosen.flatMap((other) => {
        const players = open.filter(({ without, others }) => without.has(item.id) && others.includes(other.id)).length
        return players ? [{ item: item.id, other: other.id, players }] : []
      }),
    )
    const [next] = pairs.sort(
      (a, b) =>
        Number(fits(b.other, b.item)) - Number(fits(a.other, a.item)) ||
        b.players - a.players ||
        Math.abs(slotOf(a.item) - slotOf(a.other)) - Math.abs(slotOf(b.item) - slotOf(b.other)),
    )
    if (!next) break
    places.get(next.item)!.push({ id: next.other, players: next.players })
    for (const { without, others } of open) {
      if (!without.has(next.item) || !others.includes(next.other)) continue
      without.delete(next.item)
      others.splice(others.indexOf(next.other), 1)
    }
  }
  return six.map((item) => usualOf([item, ...places.get(item.id)!.sort((a, b) => b.players - a.players)])!)
}

/** The enchantment in a slot of a build. */
const inSlot = (build: PublicBuild, slot: number) =>
  build.enchantments.find((entry) => entry.slot === slot)?.enchantmentId

/**
 * The usual enchantment set: the main branch most players take with its usual three, then the two side ones usual with
 * that branch, so the set is one the game allows. A piece names in its place only what the game lets stand there beside
 * the rest: another of its branch and tier, or a side one that others pair with the same second. Three of another main
 * branch, or two other side ones, are told as the set they are.
 */
function usualEnchantments(
  played: readonly Played[],
  everyone: readonly Played[],
  { branchOf }: PieceCatalog,
): { pieces: UsualPiece[]; sets: UsualSet[] } {
  const branchIn = ({ build }: Played) => branchOf(inSlot(build, 1) ?? "") ?? ""
  const [main] = tally(played, (entry) => [branchIn(entry)], everyone)
  if (!main) return { pieces: [], sets: [] }
  const inMain = (list: readonly Played[]) => list.filter((entry) => branchIn(entry) === main.id)
  const threeOf = ({ build }: Played) =>
    PRIMARY_SLOTS.map((slot) => inSlot(build, slot)).filter((id) => id !== undefined)
  const sideOf = ({ build }: Played) => enchantmentBranches(build.enchantments).side.map((entry) => entry.enchantmentId)

  const three = PRIMARY_SLOTS.flatMap((slot) => {
    const ids = ({ build }: Played) => [inSlot(build, slot)].filter((id) => id !== undefined)
    return usualOf(tally(inMain(played), ids, inMain(everyone))) ?? []
  })

  // Of the pairs that were played with that branch, the one whose two are chosen most.
  const chosen = new Map(tally(played, sideOf).map(({ id, players }) => [id, players]))
  const shared = (pair: Choice) => pair.id.split(",").reduce((sum, id) => sum + chosen.get(id)!, 0)
  const [pair] = tally(inMain(played), (entry) => [sideOf(entry).join()].filter(Boolean), everyone).sort(
    (a, b) => shared(b) - shared(a),
  )
  const usual = pair?.id.split(",") ?? []

  // Where another main branch cannot stand beside the usual two, or its own two beside the usual three, as when two
  // branches trade places, the five are told as one.
  const whole = (entry: Played) =>
    branchIn(entry) !== main.id &&
    (sideOf(entry).some((id) => branchOf(id) === main.id) || usual.some((id) => branchOf(id) === branchIn(entry)))
  const apart = played.filter((entry) => !whole(entry))
  const two = usual.flatMap((id) => {
    const players = apart.filter((entry) => sideOf(entry).includes(id)).length
    const beside = apart
      .map(sideOf)
      .filter((ids) => !ids.includes(id) && ids.some((other) => usual.includes(other)))
      .map((ids) => ids.filter((other) => !usual.includes(other)))
    return usualOf([{ id, players }, ...tally(beside, (ids) => ids)]) ?? []
  })

  // Two side ones are the same pair whichever stands first.
  const setsOf = (from: number, list: readonly string[][]) => {
    const known = new Map(list.map((ids) => [[...ids].sort().join(), ids]))
    return tally(list, (ids) => (ids.length ? [[...ids].sort().join()] : [])).map(({ id, players }): UsualSet => ({
      from,
      ids: known.get(id)!,
      players,
    }))
  }
  return {
    pieces: [...three, ...two],
    sets: [
      ...setsOf(0, apart.filter((entry) => branchIn(entry) !== main.id).map(threeOf)),
      ...setsOf(
        three.length,
        apart.map(sideOf).filter((ids) => !ids.some((id) => usual.includes(id))),
      ),
      ...setsOf(
        0,
        played.filter(whole).map((entry) => [...threeOf(entry), ...sideOf(entry)]),
      ),
    ],
  }
}

const kindsOf = (stones: StoneMix["stones"]) =>
  stones
    .map((stone) => stone.id)
    .sort()
    .join()

/**
 * How each colour of the arcana page is filled. Pages often differ by a stone or two of the same pair, so ways with the
 * same stones count as one and are shown with their most common split.
 */
function usualArcana(played: readonly Played[], everyone: readonly Played[], { colorOf }: PieceCatalog): UsualColor[] {
  const colors = [...new Set(played.flatMap(({ build }) => build.arcana.map((entry) => colorOf(entry.arcanaId) ?? "")))]
  return colors
    .sort((a, b) => COLORS.indexOf(a) - COLORS.indexOf(b))
    .map((color) => {
      const fillsOf = (list: readonly Played[]) =>
        list.flatMap(({ build }) => {
          const stones = build.arcana
            .filter((entry) => (colorOf(entry.arcanaId) ?? "") === color)
            .map((entry) => ({ id: entry.arcanaId, quantity: entry.quantity }))
            .sort((a, b) => b.quantity - a.quantity)
          return stones.length ? [stones] : []
        })
      const fills = fillsOf(played)
      const mixes = tally(fills, (stones) => [kindsOf(stones)], fillsOf(everyone)).map(({ id, players }): StoneMix => {
        const same = fills.filter((stones) => kindsOf(stones) === id)
        const [split] = tally(same, (stones) => [JSON.stringify(stones)])
        return { stones: JSON.parse(split!.id), players }
      })
      const [first, ...instead] = mixes.sort(
        // Of equal ones the plainer first: a mix of many kinds is one player's own.
        (a, b) => b.players - a.players || a.stones.length - b.stones.length,
      )
      return { ...first!, color, instead }
    })
}

function usualBuild(
  way: HeroWay,
  played: readonly Played[],
  everyone: readonly Played[],
  catalog: PieceCatalog,
): UsualBuild {
  const items = usualItems(played, everyone, catalog)
  const { pieces: enchantments, sets: enchantmentSets } = usualEnchantments(played, everyone, catalog)
  const arcana = usualArcana(played, everyone, catalog)
  const spell = usualOf(tally(played, ({ build }) => (build.spellId ? [build.spellId] : []), everyone))

  const codes = new Map<string, string | null>()
  for (const { build } of played) {
    for (const item of build.items) codes.set(item.itemId, item.code)
    for (const entry of build.enchantments) codes.set(entry.enchantmentId, entry.code)
    for (const entry of build.arcana) codes.set(entry.arcanaId, entry.code)
    if (build.spellId) codes.set(build.spellId, build.spellCode)
  }
  const codeOf = (id: string) => codes.get(id) ?? null
  return {
    way,
    players: played.length,
    items,
    enchantments,
    enchantmentSets,
    arcana,
    spell,
    build: {
      contentKey: `usual-${way}`,
      positions: [1],
      items: items.map((item, at) => ({ slot: at + 1, itemId: item.id, code: codeOf(item.id) })),
      enchantments: enchantments.map(({ id }, at) => ({ slot: at + 1, enchantmentId: id, code: codeOf(id) })),
      arcanaPageId: null,
      arcana: arcana
        .flatMap(({ stones }) => stones)
        .map(({ id, quantity }) => ({ arcanaId: id, code: codeOf(id), quantity })),
      arcanaPageUse: null,
      spellId: spell?.id ?? null,
      spellCode: spell ? codeOf(spell.id) : null,
    },
  }
}

/**
 * The players of each way the hero is played, the most common way first, and all of them together. A way only one player
 * takes is left out beside a more common one, and where every way has a single player all are added up together.
 */
function waysPlayed(markets: readonly MarketBuilds[], catalog: PieceCatalog) {
  // Builds of equal content come once with every place they hold; each place is one player.
  const played = markets.flatMap(({ builds }) =>
    builds.flatMap((build) => build.positions.map((): Played => ({ build }))),
  )
  const byWay = new Map<HeroWay, Played[]>()
  for (const entry of played) {
    const way = wayOf(entry.build, catalog)
    byWay.set(way, [...(byWay.get(way) ?? []), entry])
  }
  const ordered = [...byWay].sort(([, a], [, b]) => b.length - a.length)
  const common = ordered.filter(([, entries]) => entries.length >= 2)
  const ways = common.length ? common : ordered.slice(0, 1).map(([way]): [HeroWay, Played[]] => [way, played])
  return { ways, everyone: ways.flatMap(([, entries]) => entries) }
}

/** The usual build of each way the hero is played, the most common way first. */
export function usualBuilds(markets: readonly MarketBuilds[], catalog: PieceCatalog): UsualBuild[] {
  const { ways, everyone } = waysPlayed(markets, catalog)
  return ways.map(([way, played]) => usualBuild(way, played, everyone, catalog))
}

/**
 * The arcana of everyone where all ways to play the hero usually fill every colour alike, so it is told once; nothing
 * where a way differs, or there is only one.
 */
export function sharedArcana(markets: readonly MarketBuilds[], catalog: PieceCatalog): UsualColor[] | null {
  const { ways, everyone } = waysPlayed(markets, catalog)
  const pages = new Set(
    ways.map(([, played]) =>
      usualArcana(played, everyone, catalog)
        .map(({ stones }) => kindsOf(stones))
        .join(";"),
    ),
  )
  return ways.length > 1 && pages.size === 1 ? usualArcana(everyone, everyone, catalog) : null
}
