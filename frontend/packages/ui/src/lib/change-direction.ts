import { localeText } from "./locale-text.ts"

/**
 * Which way a recorded patch change moved, read from its numbers instead of trusting a hand-picked label. A field
 * knows whether a smaller number helps the hero (cooldown, mana cost, charge time) or a bigger one does (damage,
 * healing, range); the numbers say whether the value went up or down at every skill rank, every hero level and in
 * every stat share. Together they say whether the change made the hero stronger, weaker, or stronger in one part and
 * weaker in another. A value that cannot be read as numbers, or a field whose better side is unclear, gives no answer.
 */

/** Whether a field helps the hero more as its number grows or as it shrinks. */
export type FieldPolarity = "higher" | "lower"

/** Which way the numbers of a value moved. */
export type ValueDirection = "up" | "down" | "mixed" | "same"

/** What the change did to the hero: stronger, weaker, or stronger somewhere and weaker elsewhere. */
export type ChangeEffect = "BUFF" | "NERF" | "MIXED"

// Fields that help as they shrink: waiting, paying or slowing oneself down less is better.
const LOWER_IS_BETTER = [
  /(?:^|[._])cooldown(?:Seconds)?$/i,
  /Cooldown$/,
  /Cost(?:Percent)?$/i,
  /^(?:cast|charge|chargeTime|chargeInterval|attackInterval|shockInterval|resetInterval|hitTime|explosionDelay|stealthDelay|furballRespawn|recovery)Seconds$/,
  /^selfSlow(?:Percent)?$/,
  /^multiTargetDamageReduction$/,
]

// Fields named like a known side but whose better side depends on the skill: left without an answer.
const UNCLEAR = [
  /^(?:stackLimit|maxStacks|maximumDamageReduction|maxDamagePerHit|detectionRadius|detectionRange|immobileSeconds)$/,
  /^(?:nonHeroRatio|damageType|healTiming|onHitEffect|stackEffect|allyBuff|flightOnHit)$/,
]

// Fields that help as they grow: more damage, healing, reach, control, speed, share of a stat, refunds.
const HIGHER_IS_BETTER =
  /damage|heal|shield|speed|range|radius|distance|duration|seconds|bonus|ratio|coefficient|percent|perstack|reduction|slow|steal|armor|defense|resistance|pierce|crit|chance|health|count|stacks|refund|conversion|attack|width|gold|weaken|dash|regen|energy|mana|tenacity|cooldown_reduction|^hp$/i

/** Whether a smaller or a bigger number of a field helps the hero; null when the field's name does not say. */
export function fieldPolarity(key: string | null | undefined): FieldPolarity | null {
  if (!key) return null
  // Keys may carry the skill they belong to, such as "skill_2.cooldownSeconds".
  const field = key.slice(key.lastIndexOf(".") + 1)
  if (UNCLEAR.some((pattern) => pattern.test(field))) return null
  if (LOWER_IS_BETTER.some((pattern) => pattern.test(field))) return "lower"
  return HIGHER_IS_BETTER.test(field) ? "higher" : null
}

// The same sides for a field named in words, as a level table of the game labels its rows.
const LOWER_LABELS = /hồi chiêu|tiêu hao|năng lượng|thời gian (?:niệm|vận|nạp|hồi)|cooldown|mana cost|energy cost/i
const HIGHER_LABELS =
  /sát thương|hồi máu|hồi phục|lá chắn|tốc|tầm|phạm vi|thời gian|choáng|hất|câm|trói|làm chậm|giáp|xuyên|hút máu|chí mạng|tỷ lệ|tỉ lệ|cộng thêm|damage|heal|shield|speed|range|duration|stun|slow/i

/** Whether a smaller or a bigger number helps, read from a row label in words; null when the words do not say. */
export function labelPolarity(label: string | null | undefined): FieldPolarity | null {
  const text = (label ?? "").trim()
  if (!text) return null
  // A cooldown reduction share cuts cooldowns, so more of it helps.
  if (/^giảm hồi chiêu|cooldown reduction/i.test(text)) return "higher"
  if (LOWER_LABELS.test(text)) return "lower"
  return HIGHER_LABELS.test(text) ? "higher" : null
}

/** A value as numbers: points along the ranks or levels it spans, and the share of each stat it adds. */
interface Reading {
  /** The base number at the first and the last rank (or hero level); one point when it never changes. */
  points: number[]
  /** Whether the points are the value at each rank, listed one by one. */
  listed: boolean
  shares: Record<string, number>
  unit: string
  /** Words after the numbers that say what they count, such as "per stack"; both sides must say the same. */
  qualifier: string
}

const NUMBER = String.raw`\d+(?:\.\d+)?`
// vi-only: units the way recorded game values write them
const UNIT = String.raw`%|s|giây|m/giây|m`
const SCALAR = new RegExp(String.raw`^(${NUMBER})\s*(${UNIT})?$`, "i")
const RANGE = new RegExp(String.raw`^(${NUMBER})\s*(${UNIT})?\s*[–—~]\s*(${NUMBER})\s*(${UNIT})?$`, "i")
const PER_RANK = new RegExp(String.raw`^(${NUMBER})\s*(%)?\s*\*\s*RANK$`)
const WITH_WORDS = new RegExp(String.raw`^(${NUMBER})\s*(${UNIT})?\s*(.+)$`, "i")
const RANK_WORDS = /^(?:\/|mỗi\s+)cấp\s+chiêu$/i
const LEVEL_WORDS = /^(?:\/|mỗi\s+|\*\s*)cấp\s+tướng$/i
const LEVEL_OR_RANK_WORDS = /^(?:\/|mỗi\s+)cấp$/i

const STAT_NAMES: [RegExp, string][] = [
  [/^(?:bonusPhysicalAttack|công vật lý cộng thêm|công vật lý thêm)$/i, "bonusPhysicalAttack"],
  [/^(?:physicalAttack|công vật lý)$/i, "physicalAttack"],
  [/^(?:magicAttack|công phép)$/i, "magicAttack"],
  [/^(?:maxHealth|máu tối đa)$/i, "maxHealth"],
]

function statName(words: string) {
  const text = words.trim().replace(/\s+/g, " ")
  for (const [pattern, name] of STAT_NAMES) if (pattern.test(text)) return name
  // Any other stat keeps its own words, so the same words on both sides still compare.
  return /^[\p{L}\s]+$/u.test(text) ? text.toLocaleLowerCase("vi-VN") : null
}

const unitOf = (unit: string | undefined) => {
  const value = (unit ?? "").trim().toLowerCase()
  return value === "s" || value === "giây" ? "" : value
}

/**
 * Reads one recorded value. `ranks` is how many levels the skill has; a passive (one rank) reads a bare "per level" as
 * per hero level, an active skill as per skill rank.
 */
export function readChangeNumbers(value: unknown, ranks = 6): Reading | null {
  if (typeof value === "number") return { points: [value], listed: false, shares: {}, unit: "", qualifier: "" }
  if (Array.isArray(value)) {
    const cells = value.map((cell) => readChangeNumbers(cell, 1))
    if (!cells.length || cells.some((cell) => !cell || cell.points.length !== 1)) return null
    const first = cells[0]!
    if (cells.some((cell) => cell!.unit !== first.unit || !sameShares(cell!.shares, first.shares))) return null
    return {
      points: cells.map((cell) => cell!.points[0]!),
      listed: true,
      shares: first.shares,
      unit: first.unit,
      qualifier: "",
    }
  }
  if (typeof value !== "string") return null

  let text = value
    .trim()
    .replaceAll("−", "-")
    .replaceAll("×", "*")
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/\s+/g, " ")
  if (!text || /[,;]/.test(text)) return null

  // Words in brackets that hold no number only explain the value; a "by skill rank" note says the list is by rank.
  text = text.replace(/\(\s*theo cấp chiêu\s*\)/gi, "").replace(/\((?:rank-1)\)/g, "RANK")
  let qualifier = ""
  const tail = /\s+((?:mỗi|trong|khi|với)\s.*|\([^()\d]*\))$/iu.exec(text)
  if (tail && !/^mỗi\s+(?:\d+\s+)?cấp/i.test(tail[1]!)) {
    qualifier = tail[1]!.toLocaleLowerCase("vi-VN")
    text = text.slice(0, tail.index).trim()
  }
  // A bracket around a signed term, such as "45 (+6 per rank)", is just that term.
  text = text
    .replace(/\(\s*([+-])\s*([^()]*)\)/g, " $1 $2")
    .replace(/\s+/g, " ")
    .trim()
  if (/[()]/.test(text)) return null

  // A list by rank, "4/5/6", may be followed by stat shares.
  const list = new RegExp(String.raw`^(${NUMBER}(?:%)?(?:\s*/\s*${NUMBER}(?:%)?)+)(.*)$`).exec(text)
  let listed: number[] | null = null
  let listUnit = ""
  if (list && !/^\s*\/?\s*cấp/i.test(list[2]!)) {
    const cells = list[1]!.split("/").map((cell) => cell.trim())
    listUnit = cells[0]!.endsWith("%") ? "%" : ""
    if (cells.some((cell) => cell.endsWith("%") !== (listUnit === "%"))) return null
    listed = cells.map((cell) => Number(cell.replace("%", "")))
    text = list[2]!.trim()
    if (text && !/^[+-]/.test(text)) return null
  }

  const signed = text && !/^[+-]/.test(text) ? `+ ${text}` : text
  const terms = signed.match(/[+-]\s*[^+-]+/g) ?? []
  if (terms.join("").replace(/\s/g, "") !== signed.replace(/\s/g, "") || (!terms.length && !listed)) return null

  let constant = 0
  let perRank = 0
  let perLevel = 0
  let range: [number, number] | null = null
  let unit: string | null = listed ? listUnit : null
  const shares: Record<string, number> = {}
  const setUnit = (next: string) => {
    if (unit !== null && unit !== next) return false
    unit = next
    return true
  }

  for (const raw of terms) {
    const sign = raw.trim().startsWith("-") ? -1 : 1
    const term = raw.trim().slice(1).trim()
    let match: RegExpExecArray | null
    if ((match = SCALAR.exec(term))) {
      if (!setUnit(unitOf(match[2]))) return null
      constant += sign * Number(match[1])
    } else if ((match = RANGE.exec(term))) {
      if (range || sign < 0 || !setUnit(unitOf(match[4] ?? match[2]))) return null
      range = [Number(match[1]), Number(match[3])]
    } else if ((match = PER_RANK.exec(term))) {
      if (!setUnit(unitOf(match[2]))) return null
      perRank += sign * Number(match[1])
    } else if ((match = WITH_WORDS.exec(term))) {
      const words = match[3]!.trim()
      const number = sign * Number(match[1])
      if (RANK_WORDS.test(words) || (LEVEL_OR_RANK_WORDS.test(words) && ranks > 1)) {
        if (!setUnit(unitOf(match[2]))) return null
        perRank += number
      } else if (LEVEL_WORDS.test(words) || LEVEL_OR_RANK_WORDS.test(words) || /^\*\s*heroLevel$/.test(words)) {
        if (!setUnit(unitOf(match[2]))) return null
        perLevel += number
      } else {
        const stat = statName(words.replace(/^\*\s*/, ""))
        if (!stat || (match[2] && match[2] !== "%")) return null
        shares[stat] = (shares[stat] ?? 0) + (match[2] === "%" ? number / 100 : number)
      }
    } else return null
  }

  const last = Math.max(ranks, 1)
  // A range runs from the first to the last rank, or across hero levels for a skill with one rank.
  const start = constant + (range ? range[0] : 0)
  const end = constant + (range ? range[1] : 0) + perRank * (last - 1)
  let points: number[]
  if (listed) {
    if (range || perRank || perLevel || constant) return null
    points = listed
  } else if (perLevel) {
    // A share per hero level counts from level 1 to 15, the most a hero reaches.
    points = [start + perLevel, end + perLevel * 15]
  } else points = start === end ? [start] : [start, end]
  return { points, listed: !!listed, shares, unit: unit ?? "", qualifier }
}

function sameShares(left: Record<string, number>, right: Record<string, number>) {
  const keys = new Set([...Object.keys(left), ...Object.keys(right)])
  return [...keys].every((key) => left[key] === right[key])
}

const EPSILON = 1e-9
const signOf = (difference: number) => (Math.abs(difference) < EPSILON ? 0 : Math.sign(difference))

/** Which way a value moved from before to after; null when either side cannot be read or they count different things. */
export function valueDirection(before: unknown, after: unknown, ranks = 6): ValueDirection | null {
  const old = readChangeNumbers(before, ranks)
  const next = readChangeNumbers(after, ranks)
  if (!old || !next || old.unit !== next.unit || old.qualifier !== next.qualifier) return null

  const signs: number[] = []
  if (old.listed && next.listed) {
    if (old.points.length !== next.points.length) return null
    old.points.forEach((point, index) => signs.push(signOf(next.points[index]! - point)))
  } else {
    // A value that changes linearly is compared where it starts and where it ends; in between it cannot cross back.
    const ends = (points: number[]) => [points[0]!, points[points.length - 1]!]
    const [oldStart, oldEnd] = ends(old.points)
    const [newStart, newEnd] = ends(next.points)
    signs.push(signOf(newStart! - oldStart!), signOf(newEnd! - oldEnd!))
  }
  for (const stat of new Set([...Object.keys(old.shares), ...Object.keys(next.shares)]))
    signs.push(signOf((next.shares[stat] ?? 0) - (old.shares[stat] ?? 0)))

  const up = signs.some((sign) => sign > 0)
  const down = signs.some((sign) => sign < 0)
  return up && down ? "mixed" : up ? "up" : down ? "down" : "same"
}

/** What a direction of a field's number did to the hero. */
export function directionEffect(direction: ValueDirection | null, polarity: FieldPolarity | null): ChangeEffect | null {
  if (!direction || !polarity || direction === "same") return null
  if (direction === "mixed") return "MIXED"
  return (direction === "up") === (polarity === "higher") ? "BUFF" : "NERF"
}

/** How many ranks a skill has, from its key "skill-{slot}-{form}": the passive one, the ultimate three, others six. */
export function skillRankCountOfKey(skillKey: string | null | undefined): number {
  const slot = /^(?:capture-)?skill-(\d+)/.exec(skillKey ?? "")?.[1]
  if (skillKey === "passive" || skillKey === "capture-passive" || slot === "0") return 1
  return slot === "3" ? 3 : 6
}

/** A recorded change line, as the Wiki and Admin read it. */
export interface DirectedChange {
  type?: string | null
  changeKind?: string | null
  skillKey?: string | null
  fieldKey?: string | null
  statKey?: string | null
  oldValue?: unknown
  newValue?: unknown
}

/** What a change line's numbers did to the hero; null when they cannot tell. */
export function changeEffect(change: DirectedChange, ranks?: number): ChangeEffect | null {
  return changeMovement(change, ranks)?.effect ?? null
}

/**
 * Whether a line's label says the opposite of its numbers: a buff whose numbers made the hero weaker, or a nerf
 * whose numbers made it stronger. A label on a change that is stronger somewhere and weaker elsewhere is a judgement,
 * not a mistake, and is left alone.
 */
export function labelContradictsNumbers(change: DirectedChange, ranks?: number): ChangeEffect | null {
  const effect = changeEffect(change, ranks)
  if (change.changeKind === "BUFF" && effect === "NERF") return effect
  if (change.changeKind === "NERF" && effect === "BUFF") return effect
  return null
}

/** For each rank of a table, whether the new number helps the hero (BUFF), hurts it (NERF) or did not move (null). */
export function rankCellEffects(
  before: readonly (string | null)[],
  after: readonly (string | null)[],
  polarity: FieldPolarity | null,
): (ChangeEffect | null)[] {
  return before.map((old, index) => {
    const next = after[index]
    if (old === null || next === null || next === undefined) return null
    return directionEffect(valueDirection(old, next, 1), polarity)
  })
}

const DIRECTION_WORDS: Record<Exclude<ValueDirection, "same">, readonly [string, string]> = {
  up: ["Tăng", "Higher"],
  down: ["Giảm", "Lower"],
  mixed: ["Có tăng có giảm", "Mixed"],
}

/** The word for which way a number moved, in the reader's language. */
export const valueDirectionLabel = (direction: Exclude<ValueDirection, "same">, locale: string) =>
  localeText(locale)(...DIRECTION_WORDS[direction])

const EFFECT_WORDS: Record<ChangeEffect, readonly [string, string]> = {
  BUFF: ["mạnh hơn", "stronger"],
  NERF: ["yếu hơn", "weaker"],
  MIXED: ["mạnh chỗ này, yếu chỗ khác", "stronger in one part, weaker in another"],
}

/** What a change did to the hero, as a few words for a tooltip or a screen reader. */
export const changeEffectLabel = (effect: ChangeEffect, locale: string) => localeText(locale)(...EFFECT_WORDS[effect])

/**
 * Which way a change line's numbers moved, and what that did to the hero when the field says which side helps. Null
 * when the numbers cannot be read or did not move.
 */
export function changeMovement(
  change: DirectedChange,
  ranks?: number,
): { direction: Exclude<ValueDirection, "same">; effect: ChangeEffect | null } | null {
  const key = change.fieldKey ?? change.statKey
  if (!key || change.oldValue === null || change.oldValue === undefined) return null
  const count = ranks ?? (change.statKey && !change.fieldKey ? 1 : skillRankCountOfKey(change.skillKey))
  const direction = valueDirection(change.oldValue, change.newValue, count)
  if (!direction || direction === "same") return null
  return { direction, effect: directionEffect(direction, fieldPolarity(key)) }
}

/**
 * The colour a moved line reads in: what its numbers did when they say it plainly, else the editor's own label of a
 * buff or a nerf (a change stronger in one part and weaker in another is a judgement), else an adjustment.
 */
export function movementTone(
  movement: { effect: ChangeEffect | null },
  storedKind: string | null | undefined,
): "BUFF" | "NERF" | "ADJUSTMENT" {
  if (movement.effect === "BUFF" || movement.effect === "NERF") return movement.effect
  return storedKind === "BUFF" || storedKind === "NERF" ? storedKind : "ADJUSTMENT"
}

/**
 * What a moved line is said to have done to the hero: the numbers' verdict, else the editor's buff or nerf for a field
 * the numbers cannot rate; null for a change that is stronger in one part and weaker in another with no such label.
 */
export function movementVerdict(
  movement: { effect: ChangeEffect | null },
  storedKind: string | null | undefined,
): "BUFF" | "NERF" | null {
  const tone = movementTone(movement, storedKind)
  return tone === "ADJUSTMENT" ? null : tone
}
