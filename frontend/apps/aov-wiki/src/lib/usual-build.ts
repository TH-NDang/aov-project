import { BUILD_ITEM_SLOTS, onePerBuild } from "@aov/ui/lib/build-items"
import { PRIMARY_SLOTS } from "@aov/ui/lib/enchantment-set"
import { enchantmentBranches } from "@aov/ui/lib/hero-builds"
import { JUNGLE_SPELL } from "@aov/ui/lib/build-fit"
import type { PublicBuild } from "./hero-api"

/**
 * What the top players of every market usually build on a hero, added up from the recommended builds of all markets
 * (ADR-026): the six items most of them hold, the usual enchantments, arcana and talent, and for each piece only what
 * others take in its place. Every player counts once in the place of a piece, so what is told there never adds up to
 * more than all of them.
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

/** Enchantments that only go in together: another main branch, with its three or all five, or another pair of side ones. */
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
  /** What others take in the place of the three main enchantments or of the two side ones as a whole. */
  enchantmentSets: UsualSet[]
  /** The arcana page colour by colour: red, purple, green. */
  arcana: UsualColor[]
  spell: UsualPiece | null
  /** The usual build in the shape of a recommended one, to open on the Build page. */
  build: PublicBuild
}

/** How many other choices are kept beside the usual one. */
const INSTEAD = 2
/**
 * Whether a choice beside the usual one is told. That of a single player among many says nothing yet, but it does among
 * four or fewer, and so does one as common as the usual one, which is then only the first of equals.
 */
const isChoice = (players: number, of: number, usual: number) =>
  players >= usual || players / of >= (players >= 2 ? 0.15 : 0.25)
/**
 * How many of the players are not among those told for a place, each with something of their own there; none where that
 * is a single one among many.
 */
export function scattered(of: number, told: readonly { players: number }[]) {
  const rest = told.reduce((left, { players }) => left - players, of)
  return rest > 0 && isChoice(rest, of, Infinity) ? rest : 0
}

/** A colour filled by more kinds than this is one player's tinkering, not a way to tell others. */
const PAIR = 2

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

/** The first of a tally with the others worth telling in its place. */
function usualOf([first, ...others]: readonly Choice[], of: number): UsualPiece | null {
  if (!first) return null
  return { ...first, instead: others.filter(({ players }) => isChoice(players, of, first.players)).slice(0, INSTEAD) }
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
 * one: their other items fill the places of the usual ones they are without, one for one. What most players change
 * alike is paired first, a pair of boots with the other pair of boots.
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
    const held = new Set(build.items.map((item) => item.itemId))
    return {
      without: new Set(six.flatMap(({ id }) => (held.has(id) ? [] : [id]))),
      others: new Set([...held].filter((id) => !six.some((item) => item.id === id))),
    }
  })
  // One of a group goes in the place of its group; any other item in a place that is free to change.
  const groupKept = (id: string) => six.some((item) => onePerBuild(groupOf(id)) && groupOf(item.id) === groupOf(id))
  const fits = (other: string, item: string) =>
    groupKept(other) ? groupOf(item) === groupOf(other) : !onePerBuild(groupOf(item))
  const places = new Map(six.map(({ id }) => [id, [] as Choice[]]))
  for (;;) {
    const pairs = six.flatMap((item) =>
      chosen.flatMap((other) => {
        const players = open.filter(({ without, others }) => without.has(item.id) && others.has(other.id)).length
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
      if (!without.has(next.item) || !others.has(next.other)) continue
      without.delete(next.item)
      others.delete(next.other)
    }
  }
  return six.map((item) =>
    usualOf([item, ...places.get(item.id)!.sort((a, b) => b.players - a.players)], played.length)!,
  )
}

/** The enchantment in a slot of a build. */
const inSlot = (build: PublicBuild, slot: number) =>
  build.enchantments.find((entry) => entry.slot === slot)?.enchantmentId

/**
 * The usual enchantment set: the main branch most players take with its usual three, then the two side ones usual with
 * that branch, so the set is one the game allows. A piece names in its place only what the game lets stand there beside
 * the rest: another of its branch and tier, or a side one that others pair with the same second. Players of another main
 * branch, or with two other side ones, are told as a set.
 */
function usualEnchantments(
  played: readonly Played[],
  everyone: readonly Played[],
  { branchOf }: PieceCatalog,
): { pieces: UsualPiece[]; sets: UsualSet[] } {
  const branchIn = ({ build }: Played) => branchOf(inSlot(build, 1) ?? "") ?? ""
  const [main, ...branches] = tally(played, (entry) => [branchIn(entry)], everyone)
  if (!main) return { pieces: [], sets: [] }
  /** The usual three of a branch, each slot on its own: any three of a branch go together. */
  const threeOf = (branch: string) =>
    PRIMARY_SLOTS.flatMap((slot) => {
      const inBranch = (list: readonly Played[]) => list.filter((entry) => branchIn(entry) === branch)
      const ids = ({ build }: Played) => [inSlot(build, slot)].filter((id) => id !== undefined)
      return usualOf(tally(inBranch(played), ids, inBranch(everyone)), played.length) ?? []
    })
  const three = threeOf(main.id)

  const sideOf = ({ build }: Played) => enchantmentBranches(build.enchantments).side.map((entry) => entry.enchantmentId)
  const sides = tally(played, sideOf)
  const shared = (pair: Choice) =>
    pair.id.split(",").reduce((sum, id) => sum + sides.find((choice) => choice.id === id)!.players, 0)
  // Of the pairs that were played with that branch, the one whose two are chosen most.
  const pairOf = (entry: Played) => [sideOf(entry).join()].filter(Boolean)
  const [pair] = tally(
    played.filter((entry) => branchIn(entry) === main.id),
    pairOf,
    everyone,
  ).sort((a, b) => shared(b) - shared(a))
  const usual = pair?.id.split(",") ?? []
  /**
   * Another main branch brings its own side ones where the usual cannot stay beside it or its own cannot come alone, as
   * where two branches trade places. A player of it who keeps one of the usual is counted there, which leaves its three.
   */
  const sets = branches
    .filter(({ players }) => isChoice(players, played.length, main.players))
    .slice(0, INSTEAD)
    .map(({ id, players }): UsualSet => {
      const inBranch = played.filter((entry) => branchIn(entry) === id)
      const [own] = tally(inBranch, pairOf, everyone)
      const pair = own?.id.split(",") ?? []
      const clash = usual.some((side) => branchOf(side) === id) || pair.some((side) => branchOf(side) === main.id)
      const whole = clash && !inBranch.some((entry) => sideOf(entry).some((side) => usual.includes(side)))
      return { from: 0, ids: [...threeOf(id).map((piece) => piece.id), ...(whole ? pair : [])], players }
    })
  const told = sets.flatMap(({ ids }) => (ids.length > PRIMARY_SLOTS.length ? [branchOf(ids[0]!)] : []))
  // One of the usual main branch cannot stand beside it.
  const others = played
    .filter((entry) => !told.includes(branchIn(entry)))
    .map(sideOf)
    .filter((ids) => ids.every((id) => usual.includes(id) || branchOf(id) !== main.id))
  const two = usual.flatMap((id) => {
    const beside = others.filter((ids) => !ids.includes(id) && ids.some((other) => usual.includes(other)))
    const swaps = tally(beside, (ids) => ids.filter((other) => !usual.includes(other)))
    return usualOf([sides.find((choice) => choice.id === id)!, ...swaps], played.length) ?? []
  })
  const apart = others.filter((ids) => ids.length > 0 && !ids.some((id) => usual.includes(id)))
  const [least] = two.map((piece) => piece.players).sort((a, b) => a - b)
  const pairs = tally(apart, (ids) => [ids.join()])
    .filter(({ players }) => isChoice(players, played.length, least ?? 0))
    .slice(0, INSTEAD)
    .map(({ id, players }): UsualSet => ({ from: three.length, ids: id.split(","), players }))
  return { pieces: [...three, ...two], sets: [...sets, ...pairs] }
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
      const [first, ...others] = mixes.sort(
        // Of equal ones never a mix of many kinds before a plain one.
        (a, b) => b.players - a.players || Number(a.stones.length > PAIR) - Number(b.stones.length > PAIR),
      )
      return {
        ...first!,
        color,
        instead: others
          .filter((mix) => mix.stones.length <= PAIR && isChoice(mix.players, played.length, first!.players))
          .slice(0, INSTEAD),
      }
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
  const spell = usualOf(
    tally(played, ({ build }) => (build.spellId ? [build.spellId] : []), everyone),
    played.length,
  )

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
 * The arcana of all ways together, colour by colour. Ways mostly share their stones, so a colour they fill alike is told
 * once for everyone, and only the others for each way.
 */
export function usualColors(markets: readonly MarketBuilds[], catalog: PieceCatalog): ColorLine[] {
  const { ways, everyone } = waysPlayed(markets, catalog)
  const own = ways.map(([way, played]) => ({
    way,
    of: played.length,
    colors: usualArcana(played, everyone, catalog),
  }))
  return usualArcana(everyone, everyone, catalog).map((all) => {
    const fills = own.flatMap(({ way, of, colors }) => {
      const fill = colors.find((entry) => entry.color === all.color)
      return fill ? [{ ...fill, way, of }] : []
    })
    const alike = new Set(fills.map((fill) => kindsOf(fill.stones))).size === 1
    return { color: all.color, fills: alike ? [{ ...all, way: null, of: everyone.length }] : fills }
  })
}
