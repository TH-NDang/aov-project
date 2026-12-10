import type {
  ArcanaAllocation,
  BuildRole,
  GameContent,
  Lane,
  Participant,
  PictureKind,
  Reference,
  Selection,
} from "@aov/community-contracts"
import { BUILD_REFUSALS, addItem, editBuild, itemName, refused, type ItemIndex } from "./build"
import {
  MAIN_EMBLEM_TIER,
  arcanaColorLocked,
  arcanaLabel,
  arcanaStatus,
  branchLabel,
  enchantmentStatus,
  isArcanaColor,
  lostEnchantments,
  mainBranch,
  pickArcana,
  pickEnchantment,
  stonesOf,
  type LoadoutPart,
} from "./loadout"
import { seatWords } from "./seat-changes"
import { seatKey, type SeatKey } from "./timeline"
import { ARCANA_PAGE_SLOTS } from "@aov/ui/lib/arcana-page"

/** A thing taken from a picture to record: what it is and, for arcana, how many stones the picture said. */
export type Dropped = { kind: PictureKind; reference: Reference; count: number | null }

/** What is asked before a drop throws away something recorded. */
export type DropQuestion = { title: string; description: string; confirmLabel: string }

/**
 * What a thing dropped on a player writes, as a change of the player as it is when the change is applied, what the foot
 * says of it and what is asked first; or why it is not taken.
 */
export type SeatDrop =
  { change: (participant: Participant) => Participant; text: string; ask: DropQuestion | null } | { refusal: string }

/** The part of a player each kind of thing is recorded in; a hero and a player are the seat itself. */
export const PART_OF_KIND: Partial<Record<PictureKind, LoadoutPart>> = {
  SPELL: "spell",
  ENCHANTMENT: "enchantments",
  ARCANA: "arcana",
  ITEM: "equipment",
}

export const takesKind = (part: LoadoutPart) => (kind: PictureKind) => PART_OF_KIND[kind] === part

const named = (reference: Reference): Selection => ({ id: reference.id, name: reference.name })
const names = (selections: { selection: Selection }[]) =>
  selections.map(({ selection }) => selection.name || "chưa rõ tên").join(", ")

/** Records a spell, the one already recorded given up after asking. */
function spellDrop(participant: Participant, spell: Reference, who: string): SeatDrop {
  const current = participant.spell
  if (current?.id === spell.id) return { refusal: `${who} đã có phụ trợ ${spell.name}.` }
  const change = (value: Participant): Participant =>
    value.spell?.id === spell.id ? value : { ...value, spell: named(spell), spellObservedAtSeconds: null }
  return {
    change,
    text: seatWords(participant, change(participant), who),
    ask:
      current?.id || current?.name
        ? {
            title: `Thay phụ trợ của ${who}?`,
            description: `${current.name || "Phụ trợ đã ghi"} → ${spell.name}.`,
            confirmLabel: "Thay phụ trợ",
          }
        : null,
  }
}

/**
 * Records an emblem where the game puts it: a tier III, or one of the main branch recorded, is a main pick; one of
 * another branch fills a secondary place. While no main pick is recorded a tier I or II says nothing of its place.
 */
function emblemDrop(participant: Participant, emblem: Reference, who: string): SeatDrop {
  const entries = participant.enchantments.entries
  if (entries.some((entry) => entry.selection.id === emblem.id))
    return { refusal: `${who} đã có phù hiệu ${emblem.name}.` }
  const main = mainBranch(entries)
  const primary = (emblem.tier ?? 1) >= MAIN_EMBLEM_TIER || (!!main && main === emblem.branchCode)
  if (!primary && !main) return { refusal: `Chưa biết nhánh chính của ${who}. Thả phù hiệu cấp III trước.` }
  const next = pickEnchantment(entries, emblem, primary)
  if (next === entries) return { refusal: `Phù hiệu phụ cấp II cần cấp I cùng nhánh ở ô Phụ I trước.` }
  const change = (value: Participant): Participant => {
    const loadout = value.enchantments
    if (loadout.entries.some((entry) => entry.selection.id === emblem.id)) return value
    const picked = pickEnchantment(loadout.entries, emblem, primary)
    if (picked === loadout.entries) return value
    return {
      ...value,
      enchantments: { ...loadout, entries: picked, status: enchantmentStatus(picked, loadout.status) },
    }
  }
  const lost = lostEnchantments(entries, emblem, primary)
  const turned = primary && !!main && main !== emblem.branchCode
  return {
    change,
    text: seatWords(participant, change(participant), who),
    ask: lost.length
      ? {
          title: turned
            ? `Đổi nhánh chính của ${who} sang ${branchLabel(emblem.branchCode)}?`
            : `Bỏ phù hiệu không còn hợp?`,
          description: `${lost.length} phù hiệu đã ghi sẽ bị bỏ: ${names(lost)}.`,
          confirmLabel: turned ? "Đổi nhánh chính" : "Ghi phù hiệu",
        }
      : null,
  }
}

/**
 * The page with a stone of the count a picture read: as many as the colour still has room for, never more; without a
 * count, as a click on the stone does, every free slot of its colour. A colour filled by one other kind gives way to it.
 */
export function placeArcana(entries: ArcanaAllocation[], stone: Reference, count: number | null): ArcanaAllocation[] {
  const color = stone.color
  if (!isArcanaColor(color)) return entries
  if (count === null) return pickArcana(entries, stone)
  const at = entries.findIndex((entry) => entry.selection.id === stone.id)
  if (at >= 0) {
    const entry = entries[at]!
    const room = ARCANA_PAGE_SLOTS - (stonesOf(entries, color) - entry.count)
    const wanted = Math.min(room, count)
    return wanted === entry.count
      ? entries
      : entries.map((value, position) => (position === at ? { ...value, count: wanted } : value))
  }
  const free = ARCANA_PAGE_SLOTS - stonesOf(entries, color)
  const pick = (stones: number): ArcanaAllocation => ({ selection: named(stone), color, count: stones })
  if (free > 0) return [...entries, pick(Math.min(free, count))]
  if (arcanaColorLocked(entries, color)) return entries
  return [...entries.filter((entry) => entry.color !== color), pick(count)]
}

function arcanaDrop(participant: Participant, stone: Reference, count: number | null, who: string): SeatDrop {
  if (!isArcanaColor(stone.color)) return { refusal: `Wiki chưa ghi màu của ngọc ${arcanaLabel(stone.name)}.` }
  const entries = participant.arcana.entries
  const next = placeArcana(entries, stone, count)
  if (next === entries) {
    const recorded = entries.some((entry) => entry.selection.id === stone.id)
    return {
      refusal: recorded
        ? `${who} đã có ${arcanaLabel(stone.name)}.`
        : `Màu này của ${who} đã đủ ${ARCANA_PAGE_SLOTS} viên. Bớt một ngọc trong Ngọc trước.`,
    }
  }
  const change = (value: Participant): Participant => {
    const loadout = value.arcana
    const placed = placeArcana(loadout.entries, stone, count)
    return placed === loadout.entries
      ? value
      : { ...value, arcana: { ...loadout, entries: placed, status: arcanaStatus(placed, loadout.status) } }
  }
  const lost = entries.filter((entry) => !next.some((kept) => kept.selection.id === entry.selection.id))
  return {
    change,
    text: seatWords(participant, change(participant), who),
    ask: lost.length
      ? {
          title: `Thay ngọc của ${who}?`,
          description: `${lost.map(({ selection }) => arcanaLabel(selection.name)).join(", ")} → ${arcanaLabel(stone.name)}.`,
          confirmLabel: "Thay ngọc",
        }
      : null,
  }
}

/** Adds an item to what the player built, last, with the role it was last recorded with. */
function itemDrop(
  participant: Participant,
  item: Reference,
  who: string,
  index: ItemIndex,
  duration: number | null | undefined,
  role: BuildRole,
): SeatDrop {
  const add = (value: Participant) =>
    editBuild(value, duration, (steps) => addItem(steps, named(item), role, index), index)
  const result = add(participant)
  if (refused(result)) return { refusal: `${BUILD_REFUSALS[result]} (${itemName(item, index)})` }
  return {
    change: (value) => {
      const next = add(value)
      return refused(next) ? value : next
    },
    text: `Đã thêm ${itemName(item, index)} của ${who}`,
    ask: null,
  }
}

/**
 * What a spell, an emblem, a stone or an item taken from a picture writes for a player. `roles` are the roles items
 * were last recorded with, for this hero first, as the build editor takes them.
 */
export function seatDrop(
  participant: Participant,
  thing: Dropped,
  who: string,
  index: ItemIndex,
  duration: number | null | undefined,
  roles?: Record<string, BuildRole>,
): SeatDrop {
  switch (thing.kind) {
    case "SPELL":
      return spellDrop(participant, thing.reference, who)
    case "ENCHANTMENT":
      return emblemDrop(participant, thing.reference, who)
    case "ARCANA":
      return arcanaDrop(participant, thing.reference, thing.count, who)
    case "ITEM":
      return itemDrop(participant, thing.reference, who, index, duration, roles?.[thing.reference.id] ?? "CORE")
    case "HERO":
      return { refusal: "Tướng được ghi ở các lượt cấm chọn." }
    case "PLAYER":
    case "TEAM":
      return { refusal: "Tuyển thủ và đội được ghi ở đội hình." }
  }
}

/**
 * Where the players read from a picture sit in a game: each in the seat of the lane the picture shows beside the name,
 * on the side their team plays. A player without a lane, of a team not in the game, or a second player for one seat
 * (the first read is kept) has no place.
 */
export function pictureSeats(
  content: GameContent,
  players: readonly { reference: Reference; lane: Lane | null; teamId: string | null }[],
): Map<SeatKey, string> {
  const seats = new Map<SeatKey, string>()
  const seated = new Set<string>()
  for (const player of players) {
    const side = content.sides.find((entry) => entry.teamId === player.teamId)
    if (!side || !player.lane || seated.has(player.reference.id)) continue
    if (!side.participants.some((participant) => participant.lane === player.lane)) continue
    const key = seatKey(side.side, player.lane)
    if (seats.has(key)) continue
    seats.set(key, player.reference.id)
    seated.add(player.reference.id)
  }
  return seats
}
