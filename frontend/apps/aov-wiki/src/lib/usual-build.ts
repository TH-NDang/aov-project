import { BUILD_ITEM_SLOTS, onePerBuild } from "@aov/ui/lib/build-items"
import { PRIMARY_SLOTS } from "@aov/ui/lib/enchantment-set"
import { enchantmentBranches } from "@aov/ui/lib/hero-builds"
import { JUNGLE_SPELL } from "@aov/ui/lib/build-fit"
import type { PublicBuild } from "./hero-api"

/**
 * What the top players of every market usually build on a hero, added up from the recommended builds of all markets
 * (ADR-026): the six items most of them hold, the usual enchantments, arcana and talent, and for each piece only what
 * others take in its place.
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
  /** What the players without this piece take in its place, the most common first. */
  instead: Choice[]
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

/** One colour of the arcana as the whole hero plays it: told once, or for each way where the ways fill it unlike. */
export interface ColorLine {
  color: string
  fills: (UsualColor & { way: HeroWay | null; of: number })[]
}

export interface UsualBuild {
  way: HeroWay
  /** Players whose builds were added up; every `players` below is out of this. */
  players: number
  /** The usual items in the order they are bought. */
  items: UsualPiece[]
  /** The usual set by slot: the three of the main branch, then the two side ones. */
  enchantments: UsualPiece[]
  /** The arcana page colour by colour: red, purple, green. */
  arcana: UsualColor[]
  spell: UsualPiece | null
  /** The usual build in the shape of a recommended one, to open on the Build page. */
  build: PublicBuild
}

/** How many other choices are kept beside the usual one. */
const INSTEAD = 2
/** A choice of a single player among many says nothing yet. */
const isChoice = (players: number, of: number) => players >= 2 && players / of >= 0.15
/** A colour filled by more kinds than this is one player's tinkering, not a way to tell others. */
const PAIR = 2

/** The colours of an arcana page in the game's order. */
const COLORS = ["RED", "PURPLE", "GREEN"]

type Played = { build: PublicBuild }

const mean = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

/** Counts each key once a player, the most chosen first; equal ones stay in the order they came. */
function tally<T>(entries: readonly T[], keysOf: (entry: T) => Iterable<string>): Choice[] {
  const counts = new Map<string, number>()
  for (const entry of entries) for (const id of new Set(keysOf(entry))) counts.set(id, (counts.get(id) ?? 0) + 1)
  return [...counts].map(([id, players]) => ({ id, players })).sort((a, b) => b.players - a.players)
}

const holds = (build: PublicBuild, itemId: string) => build.items.some((item) => item.itemId === itemId)

function wayOf(build: PublicBuild, { groupOf }: PieceCatalog): HeroWay {
  if (build.spellCode === JUNGLE_SPELL) return "JUNGLE"
  return build.items.some((item) => groupOf(item.itemId) === "phu-tro") ? "SUPPORT" : "LANE"
}

/**
 * Puts each other choice under the usual piece its holders are most often without, among those it may stand in for;
 * of equal ones under the nearest slot.
 */
function placeOthers(
  usual: readonly Choice[],
  others: readonly Choice[],
  played: readonly Played[],
  how: {
    holds: (build: PublicBuild, id: string) => boolean
    slotOf: (id: string) => number
    standsFor: (other: string, usual: string) => boolean
  },
): UsualPiece[] {
  const pieces = usual.map((piece): UsualPiece => ({ ...piece, instead: [] }))
  for (const other of others) {
    if (!isChoice(other.players, played.length)) continue
    const holders = played.filter(({ build }) => how.holds(build, other.id))
    const without = (id: string) => holders.filter(({ build }) => !how.holds(build, id)).length
    const away = (id: string) => Math.abs(how.slotOf(id) - how.slotOf(other.id))
    const [place] = pieces
      .filter((piece) => how.standsFor(other.id, piece.id))
      .sort((a, b) => without(b.id) - without(a.id) || away(a.id) - away(b.id))
    if (place && place.instead.length < INSTEAD) place.instead.push(other)
  }
  return pieces
}

/** Where each piece stands on average. */
function meanSlots(entries: readonly { id: string; slot: number }[]) {
  const slots = new Map<string, number[]>()
  for (const { id, slot } of entries) slots.set(id, [...(slots.get(id) ?? []), slot])
  return (id: string) => mean(slots.get(id)!)
}

/** The six usual items in buying order, with what is held in their place. */
function usualItems(played: readonly Played[], { groupOf }: PieceCatalog): UsualPiece[] {
  const slotOf = meanSlots(
    played.flatMap(({ build }) => build.items.map((item) => ({ id: item.itemId, slot: item.slot }))),
  )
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

  // Another item of such a group goes under the one of its group; any other item under one that is free to change.
  const groupKept = (id: string) => six.some((item) => onePerBuild(groupOf(id)) && groupOf(item.id) === groupOf(id))
  return placeOthers(
    six.sort((a, b) => slotOf(a.id) - slotOf(b.id)),
    chosen.filter((other) => !six.some((item) => item.id === other.id)),
    played,
    {
      holds,
      slotOf,
      standsFor: (other, item) => (groupKept(other) ? groupOf(item) === groupOf(other) : !onePerBuild(groupOf(item))),
    },
  )
}

/** The enchantment in a slot of a build. */
const inSlot = (build: PublicBuild, slot: number) =>
  build.enchantments.find((entry) => entry.slot === slot)?.enchantmentId

/**
 * The usual enchantment set: the main branch most players take with its usual three, then the two side ones usual with
 * that branch, so the set is one the game allows. Under each stands only what other sets have in its place.
 */
function usualEnchantments(played: readonly Played[], { branchOf }: PieceCatalog): UsualPiece[] {
  const branchIn = (build: PublicBuild) => branchOf(inSlot(build, 1) ?? "")
  const [main] = tally(played, ({ build }) => [branchIn(build) ?? ""])
  const kin = played.filter(({ build }) => (branchIn(build) ?? "") === main?.id)
  const slotIds = (entries: readonly Played[], slot: number) =>
    tally(entries, ({ build }) => [inSlot(build, slot)].filter((id) => id !== undefined))
  const three = PRIMARY_SLOTS.flatMap((slot) => {
    const [first] = slotIds(kin, slot)
    if (!first) return []
    const all = slotIds(played, slot)
    return [
      {
        ...all.find((choice) => choice.id === first.id)!,
        instead: all
          .filter((choice) => choice.id !== first.id && isChoice(choice.players, played.length))
          .slice(0, INSTEAD),
      },
    ]
  })

  const sideOf = (build: PublicBuild) =>
    enchantmentBranches(build.enchantments).side.map((entry) => ({ id: entry.enchantmentId, slot: entry.slot }))
  const sides = tally(played, ({ build }) => sideOf(build).map((entry) => entry.id))
  const shared = (pair: Choice) =>
    pair.id.split(",").reduce((sum, id) => sum + sides.find((choice) => choice.id === id)!.players, 0)
  // Of the pairs that were played with that branch, the one whose two are chosen most.
  const [pair] = tally(kin, ({ build }) => {
    const ids = sideOf(build).map((entry) => entry.id)
    return ids.length ? [ids.join()] : []
  }).sort((a, b) => shared(b) - shared(a))
  const usual = pair?.id.split(",") ?? []
  const two = placeOthers(
    usual.map((id) => sides.find((choice) => choice.id === id)!),
    // One of the usual main branch cannot stand beside it.
    sides.filter((choice) => !usual.includes(choice.id) && branchOf(choice.id) !== main?.id),
    played,
    {
      holds: (build, id) => sideOf(build).some((entry) => entry.id === id),
      slotOf: meanSlots(played.flatMap(({ build }) => sideOf(build))),
      standsFor: () => true,
    },
  )
  return [...three, ...two]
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
function usualArcana(played: readonly Played[], { colorOf }: PieceCatalog): UsualColor[] {
  const colors = [...new Set(played.flatMap(({ build }) => build.arcana.map((entry) => colorOf(entry.arcanaId) ?? "")))]
  return colors
    .sort((a, b) => COLORS.indexOf(a) - COLORS.indexOf(b))
    .map((color) => {
      const fills = played.flatMap(({ build }) => {
        const stones = build.arcana
          .filter((entry) => (colorOf(entry.arcanaId) ?? "") === color)
          .map((entry) => ({ id: entry.arcanaId, quantity: entry.quantity }))
          .sort((a, b) => b.quantity - a.quantity)
        return stones.length ? [stones] : []
      })
      const mixes = tally(fills, (stones) => [kindsOf(stones)]).map(({ id, players }): StoneMix => {
        const same = fills.filter((stones) => kindsOf(stones) === id)
        const [split] = tally(same, (stones) => [JSON.stringify(stones)])
        return { stones: JSON.parse(split!.id), players }
      })
      const [first, ...others] = mixes
      return {
        ...first!,
        color,
        instead: others
          .filter((mix) => mix.stones.length <= PAIR && isChoice(mix.players, played.length))
          .slice(0, INSTEAD),
      }
    })
}

/** The most common talent, with the others in its place. */
function usualSpell(played: readonly Played[]): UsualPiece | null {
  const [first, ...others] = tally(played, ({ build }) => (build.spellId ? [build.spellId] : []))
  if (!first) return null
  return { ...first, instead: others.filter((spell) => isChoice(spell.players, played.length)).slice(0, INSTEAD) }
}

function usualBuild(way: HeroWay, played: readonly Played[], catalog: PieceCatalog): UsualBuild {
  const items = usualItems(played, catalog)
  const enchantments = usualEnchantments(played, catalog)
  const arcana = usualArcana(played, catalog)
  const spell = usualSpell(played)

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
 * The players of each way the hero is played, the most common way first. A way only one player takes is left out beside
 * a more common one, and where every way has a single player all are added up together.
 */
function waysPlayed(markets: readonly MarketBuilds[], catalog: PieceCatalog): (readonly [HeroWay, Played[]])[] {
  // Builds of equal content come once with every place they hold; each place is one player.
  const played = markets.flatMap(({ builds }) =>
    builds.flatMap((build) => build.positions.map((): Played => ({ build }))),
  )
  const ways = new Map<HeroWay, Played[]>()
  for (const entry of played) {
    const way = wayOf(entry.build, catalog)
    ways.set(way, [...(ways.get(way) ?? []), entry])
  }
  const ordered = [...ways].sort(([, a], [, b]) => b.length - a.length)
  const common = ordered.filter(([, entries]) => entries.length >= 2)
  return common.length ? common : ordered.slice(0, 1).map(([way]) => [way, played] as const)
}

/** The usual build of each way the hero is played, the most common way first. */
export function usualBuilds(markets: readonly MarketBuilds[], catalog: PieceCatalog): UsualBuild[] {
  return waysPlayed(markets, catalog).map(([way, played]) => usualBuild(way, played, catalog))
}

/**
 * The arcana of all ways together, colour by colour. Ways mostly share their stones, so a colour they fill alike is told
 * once for everyone, and only the others for each way.
 */
export function usualColors(markets: readonly MarketBuilds[], catalog: PieceCatalog): ColorLine[] {
  const ways = waysPlayed(markets, catalog).map(([way, played]) => ({
    way,
    of: played.length,
    colors: usualArcana(played, catalog),
  }))
  const everyone = waysPlayed(markets, catalog).flatMap(([, played]) => played)
  return usualArcana(everyone, catalog).map((all) => {
    const fills = ways.flatMap(({ way, of, colors }) => {
      const own = colors.find((entry) => entry.color === all.color)
      return own ? [{ ...own, way, of }] : []
    })
    const alike = new Set(fills.map((fill) => kindsOf(fill.stones))).size === 1
    return { color: all.color, fills: alike ? [{ ...all, way: null, of: everyone.length }] : fills }
  })
}
