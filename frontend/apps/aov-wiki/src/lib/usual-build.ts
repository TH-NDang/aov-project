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

/** Something players chose, with how many of them did; a stone with how many of it a page holds. */
export interface Choice {
  id: string
  players: number
  quantity?: number
}

export interface UsualPiece extends Choice {
  /** What the players without this piece take in its place, the most common first. */
  instead: Choice[]
}

/** A stone of the usual page, with how many of it the page holds. */
export type UsualStone = UsualPiece & { quantity: number }

export interface UsualBuild {
  way: HeroWay
  /** Players whose builds were added up; every `players` below is out of this. */
  players: number
  /** The usual items in the order they are bought. */
  items: UsualPiece[]
  /** The usual set by slot: the three of the main branch, then the two side ones. */
  enchantments: UsualPiece[]
  /** The stones of the arcana page nearest to all pages. */
  arcana: UsualStone[]
  spell: UsualPiece | null
  /** What the players of one market choose far more than the others do, for the markets that stand out. */
  markets: { regionCode: string; players: number; items: Choice[]; enchantments: Choice[]; spells: Choice[] }[]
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

function wayOf(build: PublicBuild, { groupOf }: PieceCatalog): HeroWay {
  if (build.spellCode === JUNGLE_SPELL) return "JUNGLE"
  return build.items.some((item) => groupOf(item.itemId) === "phu-tro") ? "SUPPORT" : "LANE"
}

/**
 * Puts each other choice under the usual piece its holders are most often without, among those it may stand in for;
 * of equal ones under the nearest slot.
 */
function placeOthers<T extends Choice>(
  usual: readonly T[],
  others: readonly Choice[],
  played: readonly Played[],
  how: {
    holds: (build: PublicBuild, id: string) => boolean
    slotOf: (id: string) => number
    standsFor: (other: string, usual: string) => boolean
  },
): (T & UsualPiece)[] {
  const pieces = usual.map((piece): T & UsualPiece => ({ ...piece, instead: [] }))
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

/** The page the others are nearest to, as pages often differ by a stone or two, and the other stones of each colour. */
function usualArcana(played: readonly Played[], { colorOf }: PieceCatalog): UsualStone[] {
  const pages = played.map(({ build }) => build.arcana).filter((page) => page.length)
  if (!pages.length) return []
  const counts = pages.map((page) => new Map(page.map((entry) => [entry.arcanaId, entry.quantity])))
  const apart = (a: Map<string, number>, b: Map<string, number>) =>
    [...new Set([...a.keys(), ...b.keys()])].reduce((sum, id) => sum + Math.abs((a.get(id) ?? 0) - (b.get(id) ?? 0)), 0)
  const far = counts.map((page) => counts.reduce((sum, other) => sum + apart(page, other), 0))
  const page = pages[far.indexOf(Math.min(...far))]!
  const stones = tally(played, ({ build }) => build.arcana.map((entry) => entry.arcanaId))
  const usually = (id: string) => {
    const quantities = counts.flatMap((other) => other.get(id) ?? []).sort((a, b) => a - b)
    return quantities[Math.floor(quantities.length / 2)]!
  }
  return placeOthers(
    page.map((entry) => ({ ...stones.find((stone) => stone.id === entry.arcanaId)!, quantity: entry.quantity })),
    stones
      .filter((stone) => !page.some((entry) => entry.arcanaId === stone.id))
      .map((stone) => ({ ...stone, quantity: usually(stone.id) })),
    played,
    {
      holds: (build, id) => build.arcana.some((entry) => entry.arcanaId === id),
      slotOf: () => 0,
      standsFor: (other, stone) => colorOf(other) === colorOf(stone),
    },
  )
}

/** The most common talent, with the others in its place. */
function usualSpell(played: readonly Played[]): UsualPiece | null {
  const [first, ...others] = tally(played, ({ build }) => (build.spellId ? [build.spellId] : []))
  if (!first) return null
  return { ...first, instead: others.filter((spell) => isChoice(spell.players, played.length)).slice(0, INSTEAD) }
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
    const enchantments = standOut(({ build }) => build.enchantments.map((entry) => entry.enchantmentId))
    const spells = standOut(({ build }) => (build.spellId ? [build.spellId] : []))
    return items.length || enchantments.length || spells.length
      ? [{ regionCode, players: own.length, items, enchantments, spells }]
      : []
  })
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
    markets: marketHabits(played),
    build: {
      contentKey: `usual-${way}`,
      positions: [1],
      items: items.map((item, at) => ({ slot: at + 1, itemId: item.id, code: codeOf(item.id) })),
      enchantments: enchantments.map(({ id }, at) => ({ slot: at + 1, enchantmentId: id, code: codeOf(id) })),
      arcanaPageId: null,
      arcana: arcana.map((entry) => ({ arcanaId: entry.id, code: codeOf(entry.id), quantity: entry.quantity })),
      arcanaPageUse: null,
      spellId: spell?.id ?? null,
      spellCode: spell ? codeOf(spell.id) : null,
    },
  }
}

/**
 * The usual build of each way the hero is played, the most common way first. A way only one player takes is left out
 * beside a more common one, and where every way has a single player all are added up together.
 */
export function usualBuilds(markets: readonly MarketBuilds[], catalog: PieceCatalog): UsualBuild[] {
  // Builds of equal content come once with every place they hold; each place is one player.
  const played = markets.flatMap(({ regionCode, builds }) =>
    builds.flatMap((build) => build.positions.map((): Played => ({ regionCode, build }))),
  )
  if (!played.length) return []
  const ways = new Map<HeroWay, Played[]>()
  for (const entry of played) {
    const way = wayOf(entry.build, catalog)
    ways.set(way, [...(ways.get(way) ?? []), entry])
  }
  const ordered = [...ways].sort(([, a], [, b]) => b.length - a.length)
  const common = ordered.filter(([, entries]) => entries.length >= 2)
  if (!common.length) return [usualBuild(ordered[0]![0], played, catalog)]
  return common.map(([way, entries]) => usualBuild(way, entries, catalog))
}
