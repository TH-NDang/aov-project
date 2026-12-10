import type { ArcanaAllocation, EnchantmentAllocation, ObservationStatus, Reference } from "@aov/community-contracts"
import {
  ARCANA_PAGE_SLOTS,
  arcanaChoices,
  arcanaPlaced,
  isArcanaPageColor,
  type ArcanaPageColor,
} from "@aov/ui/lib/arcana-page"
import { pairsWith } from "@aov/ui/lib/enchantment-set"

export type ArcanaColor = ArcanaPageColor

/** The parts of a player that are recorded one by one. */
export type LoadoutPart = "spell" | "enchantments" | "arcana" | "equipment"

export const ARCANA_COLORS: { code: ArcanaColor; label: string }[] = [
  { code: "RED", label: "Đỏ" },
  { code: "PURPLE", label: "Tím" },
  { code: "GREEN", label: "Xanh" },
]

export const TIER_NUMERALS = ["I", "II", "III"] as const

/** The tier of the emblem a broadcast shows beside a player, the main one of the set. */
export const MAIN_EMBLEM_TIER = 3

export const isArcanaColor = isArcanaPageColor

const BRANCH_LABELS: Record<string, string> = {
  "thap-quang-minh": "Tháp Quang Minh",
  "vuc-hon-mang": "Vực Hỗn Mang",
  "rung-nguyen-sinh": "Rừng Nguyên Sinh",
  "thanh-khoi-nguyen": "Thành Khởi Nguyên",
}

/** Name of an enchantment branch; a branch this list does not know yet reads as its code. */
export const branchLabel = (code?: string | null) => (code ? (BRANCH_LABELS[code] ?? code) : "Chưa rõ nhánh")

/** Branches in the order the game lists them, followed by any the catalogue adds later. */
export function enchantmentBranches(enchantments: Reference[]) {
  const known = Object.keys(BRANCH_LABELS)
  const present = [...new Set(enchantments.flatMap((entry) => (entry.branchCode ? [entry.branchCode] : [])))]
  return [...known.filter((code) => present.includes(code)), ...present.filter((code) => !known.includes(code))]
}

/**
 * What a stone gives, which is what a broadcast prints next to it. Catalogue names start with the colour and the
 * tier in Roman numerals, then the stats separated by slashes. Colour and tier are told by the column, and the names
 * are typed in mixed capitals, so every stat is written the same way here.
 */
export function arcanaLabel(name?: string | null) {
  const text = (name ?? "").normalize("NFC").trim()
  const stats = text.replace(/^(đỏ|tím|xanh)\s+i{1,3}\s+/iu, "")
  if (!stats) return text || "Chưa rõ loại ngọc"
  return stats
    .split("/")
    .map((stat) => stat.trim().toLocaleLowerCase("vi"))
    .filter(Boolean)
    .map((stat) => stat.charAt(0).toLocaleUpperCase("vi") + stat.slice(1))
    .join("/")
}

/** The key of a recorded stone on the page: its catalogue id, or the name it was typed by. */
const stoneKey = (selection: { id?: string | null; name?: string | null }) =>
  selection.id ?? `name:${selection.name ?? ""}`

/** The recorded stones as the shared page rules read them, with the colours of the stones on offer beside them. */
function pageOf(entries: readonly ArcanaAllocation[], offered: readonly Reference[] = []) {
  const colors = new Map<string, string | null | undefined>([
    ...offered.map((stone) => [stone.id, stone.color] as const),
    ...entries.map((entry) => [stoneKey(entry.selection), entry.color] as const),
  ])
  return {
    page: entries.map((entry) => ({ id: stoneKey(entry.selection), count: entry.count })),
    colorOf: (id: string) => colors.get(id),
  }
}

export const stonesOf = (entries: ArcanaAllocation[], color: ArcanaColor) => {
  const { page, colorOf } = pageOf(entries)
  return arcanaPlaced(page, colorOf, color)
}

/**
 * The stones of a colour a picker offers, by the shared page rules: all of them while the colour has room; once it holds
 * ten, only those recorded, so nothing new is laid out.
 */
export function offeredStones(entries: ArcanaAllocation[], color: ArcanaColor, stones: readonly Reference[]) {
  const { page, colorOf } = pageOf(entries, stones)
  return arcanaChoices(stones, page, colorOf, color, (stone) => stone.id)
}

/**
 * The status the entries themselves justify. Nothing recorded keeps what the editor said about the source: unknown,
 * or explicitly not shown. Anything recorded is partial until the page is whole, so "known" never has to be claimed.
 */
function statusFor(recorded: boolean, whole: boolean, current: ObservationStatus): ObservationStatus {
  if (!recorded) return current === "NOT_SHOWN" ? "NOT_SHOWN" : "UNKNOWN"
  return whole ? "KNOWN" : "PARTIAL"
}

export const arcanaStatus = (entries: ArcanaAllocation[], current: ObservationStatus) =>
  statusFor(
    entries.length > 0,
    ARCANA_COLORS.every((color) => stonesOf(entries, color.code) === ARCANA_PAGE_SLOTS),
    current,
  )

/** True when one more kind of stone cannot join the colour: it is full and already split between several kinds. */
export const arcanaColorLocked = (entries: ArcanaAllocation[], color: ArcanaColor) =>
  stonesOf(entries, color) >= ARCANA_PAGE_SLOTS && entries.filter((entry) => entry.color === color).length > 1

/**
 * One click on a stone. It takes every slot of its colour that is still free, which is the whole colour on a fresh
 * page; a stone already on the page is topped up the same way. A colour filled by one kind swaps to the clicked kind,
 * so a wrong click is corrected by clicking the right stone; a colour deliberately split between kinds is left alone
 * until one of them is stepped down.
 */
export function pickArcana(entries: ArcanaAllocation[], stone: Reference): ArcanaAllocation[] {
  const color = stone.color
  if (!isArcanaColor(color)) return entries
  const free = ARCANA_PAGE_SLOTS - stonesOf(entries, color)
  const chosen = entries.findIndex((entry) => entry.selection.id === stone.id)
  if (chosen >= 0) return free > 0 ? stepArcana(entries, chosen, free) : entries
  const pick = (count: number): ArcanaAllocation => ({
    selection: { id: stone.id, name: stone.name },
    color,
    count,
  })
  if (free > 0) return [...entries, pick(free)]
  if (arcanaColorLocked(entries, color)) return entries
  return entries.map((entry) => (entry.color === color ? pick(ARCANA_PAGE_SLOTS) : entry))
}

/** One step on a chosen stone, for pages that split a colour; a stone stepped down to nothing leaves the page. */
export function stepArcana(entries: ArcanaAllocation[], index: number, delta: number): ArcanaAllocation[] {
  const entry = entries[index]
  if (!entry) return entries
  const room = isArcanaColor(entry.color)
    ? ARCANA_PAGE_SLOTS - (stonesOf(entries, entry.color) - entry.count)
    : ARCANA_PAGE_SLOTS
  const count = Math.min(room, Math.max(0, entry.count + delta))
  return count === 0
    ? entries.filter((_, position) => position !== index)
    : entries.map((current, position) => (position === index ? { ...current, count } : current))
}

const primaryOf = (entries: EnchantmentAllocation[]) => entries.filter((entry) => entry.primary)
const secondaryOf = (entries: EnchantmentAllocation[]) => entries.filter((entry) => !entry.primary)

/** Branch the main picks belong to, if any is recorded. */
export const mainBranch = (entries: EnchantmentAllocation[]) => primaryOf(entries)[0]?.branchCode ?? null

/** A set is whole with the three main tiers and the two secondary places filled, nothing left over. */
export function enchantmentStatus(entries: EnchantmentAllocation[], current: ObservationStatus) {
  const { first, second, extra } = secondaryPlaces(entries)
  return statusFor(entries.length > 0, primaryOf(entries).length === 3 && !!first && !!second && !extra.length, current)
}

/** The two secondary places: 0 holds a tier I, 1 what goes with it, as `secondaryOffer` of the shared rules says. */
export type SecondaryPlace = 0 | 1

/**
 * The secondary picks as the game lays them out, outside the main branch: a tier I first, then the tier II of its
 * branch or a tier I of another. While no tier I is recorded, a lone tier II, as older data may hold, stands in the
 * second place. Whatever does not fit the two places is left over.
 */
export function secondaryPlaces(entries: EnchantmentAllocation[]) {
  const side = secondaryOf(entries)
  const first = side.find((entry) => entry.tier === 1)
  const second = first
    ? (side.find((entry) => entry.tier === 2 && pairsWith(first, entry)) ??
      side.find((entry) => entry !== first && pairsWith(first, entry)))
    : side.find((entry) => entry.tier === 2)
  return { first, second, extra: side.filter((entry) => entry !== first && entry !== second) }
}

/** Whether five emblems make a set the game allows: tiers I to III of one main branch, two secondary picks that pair. */
export function wholeEmblemSet(entries: EnchantmentAllocation[]) {
  const main = primaryOf(entries)
  const { first, second, extra } = secondaryPlaces(entries)
  const branch = main[0]?.branchCode
  return (
    main.length === 3 &&
    new Set(main.map((entry) => entry.tier)).size === 3 &&
    main.every((entry) => entry.branchCode === branch) &&
    !!first &&
    !!second &&
    !extra.length &&
    first.branchCode !== branch &&
    second.branchCode !== branch
  )
}

/** Removing a recorded emblem: a secondary tier I takes the tier II of its branch with it, which needs it. */
export function dropEnchantment(entries: EnchantmentAllocation[], dropped: EnchantmentAllocation) {
  const { first, second } = secondaryPlaces(entries)
  const gone = new Set([dropped, ...(dropped === first && second?.tier === 2 ? [second] : [])])
  return entries.filter((entry) => !gone.has(entry))
}

/**
 * The secondary place a click on an emblem fills when none is named, or null when it cannot be a secondary pick now:
 * the first place for a tier I while it is empty or holds the same branch, the second for what pairs with the first.
 * A tier II waits for the tier I of its branch.
 */
export function secondaryPlaceFor(entries: EnchantmentAllocation[], emblem: Reference): SecondaryPlace | null {
  const tier = emblem.tier ?? 1
  if (tier > 2 || (emblem.branchCode && emblem.branchCode === mainBranch(entries))) return null
  const { first } = secondaryPlaces(entries.filter((entry) => entry.primary || entry.selection.id !== emblem.id))
  if (!first) return tier === 1 ? 0 : null
  const pick = { tier, branchCode: emblem.branchCode ?? undefined }
  if (pairsWith(first, pick)) return 1
  return tier === 1 ? 0 : null
}

/**
 * A secondary pick in one place, or the one there taken off when it is clicked again. The first place takes a tier I and
 * keeps the second pick while it still pairs; the second takes what pairs with the first. Picks that no longer fit, as
 * older data may hold, give way. A pick the place cannot take changes nothing.
 */
export function pickSecondary(
  entries: EnchantmentAllocation[],
  enchantment: Reference,
  place: SecondaryPlace,
): EnchantmentAllocation[] {
  const { first, second } = secondaryPlaces(entries)
  const current = place === 0 ? first : second
  if (current?.selection.id === enchantment.id) return dropEnchantment(entries, current)
  const pick: EnchantmentAllocation = {
    selection: { id: enchantment.id, name: enchantment.name },
    primary: false,
    tier: enchantment.tier ?? 1,
    branchCode: enchantment.branchCode ?? undefined,
  }
  if (pick.tier > 2 || (pick.branchCode && pick.branchCode === mainBranch(entries))) return entries
  const main = primaryOf(entries)
  if (place === 0) {
    if (pick.tier !== 1) return entries
    const kept = second && second.selection.id !== pick.selection.id && pairsWith(pick, second) ? [second] : []
    return [...main, pick, ...kept]
  }
  return first && first.selection.id !== pick.selection.id && pairsWith(first, pick) ? [...main, first, pick] : entries
}

/**
 * One click on an enchantment, in the main tree or among the secondary picks. Clicking a chosen one removes it.
 * Otherwise it is added and whatever the game would not allow beside it gives way: main picks share one branch and
 * hold one enchantment per tier; a secondary pick goes where `secondaryPlaceFor` says.
 */
export function pickEnchantment(
  entries: EnchantmentAllocation[],
  enchantment: Reference,
  primary: boolean,
): EnchantmentAllocation[] {
  const recorded = entries.find((entry) => entry.selection.id === enchantment.id && entry.primary === primary)
  if (recorded)
    return primary
      ? entries.filter((entry) => entry.selection.id !== enchantment.id)
      : dropEnchantment(entries, recorded)
  if (!primary) {
    const place = secondaryPlaceFor(entries, enchantment)
    return place === null ? entries : pickSecondary(entries, enchantment, place)
  }
  const pick: EnchantmentAllocation = {
    selection: { id: enchantment.id, name: enchantment.name },
    primary,
    tier: enchantment.tier ?? 1,
    branchCode: enchantment.branchCode ?? undefined,
  }
  const others = entries.filter((entry) => entry.selection.id !== enchantment.id)
  const main = primaryOf(others).filter((entry) => entry.branchCode === pick.branchCode && entry.tier !== pick.tier)
  const side = secondaryOf(others).filter((entry) => entry.branchCode !== pick.branchCode)
  return [...[...main, pick].sort((a, b) => a.tier - b.tier), ...side]
}

/**
 * Emblems a broadcast gives away by themselves, though it shows no emblem page: a button the player presses (the
 * frost orb from 4:00, the revive after a death) or a spell turned into another one (the stronger heal).
 */
export const isSignalEmblem = (emblem: Pick<Reference, "activation"> | undefined) =>
  emblem?.activation === "ACTIVE" || emblem?.activation === "TALENT_UPGRADE"

/**
 * Where an emblem a broadcast gave away belongs. A tier III emblem is always the main pick of its branch. Another one
 * is a main pick when its branch is the main branch recorded and a secondary pick when another branch is; while no main
 * pick is recorded the broadcast does not tell, so the editor asks.
 */
export function signalPlace(entries: EnchantmentAllocation[], emblem: Reference): "primary" | "secondary" | null {
  if ((emblem.tier ?? 1) >= MAIN_EMBLEM_TIER) return "primary"
  const main = mainBranch(entries)
  if (!main) return null
  return main === emblem.branchCode ? "primary" : "secondary"
}

/**
 * What a click on an enchantment throws away beyond the pick whose place it takes: the other tiers of an old main
 * branch, a secondary pick that no longer pairs, or the tier II that goes with a secondary tier I clicked off. A
 * secondary click fills the place named, or the one `secondaryPlaceFor` picks.
 */
export function lostEnchantments(
  entries: EnchantmentAllocation[],
  enchantment: Reference,
  primary = true,
  place?: SecondaryPlace,
): EnchantmentAllocation[] {
  const tier = enchantment.tier ?? 1
  if (primary) {
    if (entries.some((entry) => entry.primary && entry.selection.id === enchantment.id)) return []
    const kept = pickEnchantment(entries, enchantment, true)
    const replaced = entries.find((entry) => entry.primary && entry.tier === tier)
    return entries.filter(
      (entry) => !kept.includes(entry) && entry.selection.id !== enchantment.id && entry !== replaced,
    )
  }
  const recorded = entries.find((entry) => !entry.primary && entry.selection.id === enchantment.id)
  const { first, second } = secondaryPlaces(entries)
  const at = place ?? (recorded ? (recorded === first ? 0 : 1) : secondaryPlaceFor(entries, enchantment))
  if (at === null) return []
  const kept =
    recorded && place === undefined ? dropEnchantment(entries, recorded) : pickSecondary(entries, enchantment, at)
  if (kept === entries) return []
  // The pick in the place clicked is replaced, or taken off on purpose; neither is lost.
  const own = at === 0 ? first : second
  return entries.filter((entry) => !kept.includes(entry) && entry !== own && entry.selection.id !== enchantment.id)
}
