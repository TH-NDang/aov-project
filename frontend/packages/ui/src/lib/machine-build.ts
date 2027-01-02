import { wordsIn, type WordPair } from "./locale-text.ts"
import { formatCalendarDate } from "./time-zone.ts"

/**
 * A build made by the machine (ADR-103) and the words for why each item is in it, shared so that Admin, where a build is
 * approved, and the Wiki's hero page explain it alike. The backend sends numbers and identifiers only.
 */

export type MachineDamage = "PHYSICAL" | "MAGICAL"
export type MachinePlace = "LANE" | "JUNGLE" | "SUPPORT"
export type MachineOpponent = "PHYSICAL_DAMAGE" | "MAGICAL_DAMAGE" | "TRUE_DAMAGE" | "TANKS"

/** One item the machine chose. Percentages are whole numbers, `damage` and `toughness` of a ten-second fight. */
export interface MachinePick {
  itemId: string
  /** The version brought the item, so no one has built it yet. */
  fresh: boolean
  ownCount: number
  ownTotal: number
  like: { heroId: string; count: number; total: number }[]
  damage: number
  toughness: number
  /** Item stat codes, or `passive`. */
  sources: string[]
  next: { itemId: string; damage: number | null; toughness: number | null; share: number | null }[]
  rankBefore: number | null
  rankAfter: number | null
}

export interface MachineTrial {
  itemId: string
  replaces: string
  rankBefore: number | null
  rankAfter: number
  damage: number
  toughness: number
}

export interface MachineSwap {
  against: MachineOpponent
  out: string
  in: string
  damage: number
  toughness: number
}

/** How the hero fights with the build. */
export interface MachineKit {
  /** Percent of their damage that comes from basic attacks. */
  basicShare: number
  ranged: boolean
  /** More health of their own makes their abilities hit harder. */
  healthScales: boolean
}

export interface MadeBuild {
  kit: MachineKit
  ownBuilds: number
  like: string[]
  /** The build of the version before, worked out the same way; empty for a hero that had none. */
  previous: string[]
  picks: MachinePick[]
  tries: MachineTrial[]
  swaps: MachineSwap[]
}

/** The place an item takes in a build whatever it gives. */
export type ItemPart = "BOOTS" | "JUNGLE" | "SUPPORT"

/** What of a kit makes the most of an item. */
export type ItemSuits =
  | "BASIC_ATTACKS"
  | "ATTACK_AFTER_ABILITY"
  | "ABILITIES"
  | "COOLDOWN"
  | "CONTROL"
  | "TOUGHNESS"
  | "DAMAGE_AND_TOUGHNESS"
  | "SURVIVAL"
  | "PENETRATION"

/** What a run knows of an item at its version, told once for all its builds. */
export interface ItemNote {
  itemId: string
  fresh: boolean
  part: ItemPart | null
  suits: ItemSuits | null
  /** The damage it guards against. */
  guards: "PHYSICAL" | "MAGICAL" | "BOTH" | null
  /** What it does, in a player's words, by locale. */
  use: Readonly<Record<string, string>>
}

/** What the Wiki calls an item or a hero, by identifier. */
export interface MachineNames {
  item: (id: string) => string
  hero: (id: string) => string
}

const DAMAGE: Record<MachineDamage, WordPair> = {
  PHYSICAL: ["Vật lý", "Physical"],
  MAGICAL: ["Phép", "Magic"],
}

const PLACES: Record<MachinePlace, WordPair> = {
  LANE: ["Đi đường", "Lane"],
  JUNGLE: ["Đi rừng", "Jungle"],
  SUPPORT: ["Trợ thủ", "Support"],
}

const OPPONENTS: Record<MachineOpponent, WordPair> = {
  PHYSICAL_DAMAGE: ["Địch đánh vật lý nhiều", "A lot of physical damage"],
  MAGICAL_DAMAGE: ["Địch đánh phép nhiều", "A lot of magic damage"],
  TRUE_DAMAGE: ["Địch nhiều sát thương chuẩn", "A lot of true damage"],
  TANKS: ["Địch nhiều tướng trâu", "Many tanky heroes"],
}

export const damageWords = (kind: MachineDamage, locale?: string) => wordsIn(locale, DAMAGE[kind])
export const placeWords = (place: MachinePlace, locale?: string) => wordsIn(locale, PLACES[place])
export const opponentWords = (against: MachineOpponent, locale?: string) => wordsIn(locale, OPPONENTS[against])

const SEASON_CODE = /^(\d{4})-s(\d+)$/
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

/** The version a build is for, by the code of its patch: the season that opens with it, or its day. */
export function builtVersion(patchCode: string, locale?: string) {
  const season = SEASON_CODE.exec(patchCode)
  if (season) return `S${season[2]} ${season[1]}`
  return ISO_DAY.test(patchCode) ? formatCalendarDate(patchCode, undefined, locale) : patchCode
}

/** What the items changed against the build of the version before, each in the order its build buys them. */
export function buildChange(items: readonly string[], previous: readonly string[]) {
  return {
    added: items.filter((id) => !previous.includes(id)),
    dropped: previous.filter((id) => !items.includes(id)),
  }
}

/** The machine's reasons for an item of the build as it stands; none for one an editor put in. */
export const pickOf = (made: MadeBuild, itemId: string) => made.picks.find((pick) => pick.itemId === itemId)

/**
 * Percent of damage or toughness under which two builds fight alike: the numbers leave out control, range and team mates,
 * so they say nothing surer than that.
 */
export const ALIKE = 5
/** How much of one a reader gives away without minding, for more of the other. */
export const SLIGHT = 3

export const isMore = (percent: number) => percent > ALIKE

/** The items to try that still fit, the one they take the place of being in the build and they not, and that gain. */
export const openTrials = (items: readonly string[], made: MadeBuild) =>
  made.tries.filter(
    ({ itemId, replaces, damage, toughness }) =>
      items.includes(replaces) &&
      !items.includes(itemId) &&
      (isMore(Math.max(damage, toughness)) || Math.min(damage, toughness) >= -SLIGHT),
  )

/** The swaps that still fit, in the same way. */
export const openSwaps = (items: readonly string[], made: MadeBuild) =>
  made.swaps.filter((swap) => items.includes(swap.out) && !items.includes(swap.in))

/** What the run knows of each item, by identifier. */
export const notesByItem = (notes: readonly ItemNote[]) => new Map(notes.map((note) => [note.itemId, note]))
export type ItemNotes = ReadonlyMap<string, ItemNote>

/** What an item is there for: its place in the build, or else what it gives. */
export type PickRole = ItemPart | "DAMAGE" | "TOUGHNESS" | "BOTH"

/** An item gives both once the lesser of the two is worth having by itself and is no afterthought to the other. */
const BOTH = { least: 10, ratio: 0.45 }

export function roleOf({ damage, toughness }: MachinePick, note: ItemNote | undefined): PickRole {
  if (note?.part) return note.part
  const [less, more] = damage < toughness ? [damage, toughness] : [toughness, damage]
  if (less >= BOTH.least && less >= BOTH.ratio * more) return "BOTH"
  return damage >= toughness ? "DAMAGE" : "TOUGHNESS"
}

/** The role of an item of the build as it stands; none for one an editor put in, which the machine did not weigh. */
export function roleIn(made: MadeBuild, itemId: string, notes: ItemNotes): PickRole | null {
  const pick = pickOf(made, itemId)
  return pick ? roleOf(pick, notes.get(itemId)) : (notes.get(itemId)?.part ?? null)
}
